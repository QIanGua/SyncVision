use crate::config::{COPY_BUFFER_SIZE, SOURCE_SUBDIRS, SUPPORTED_EXTENSIONS};
use chrono::{DateTime, Local};
use serde::Serialize;
use std::fs;
use std::io::{Read, Write};
use std::path::{Path, PathBuf};
use std::sync::Arc;
use std::sync::atomic::{AtomicBool, Ordering};
use std::time::{Duration, SystemTime, UNIX_EPOCH};
use walkdir::WalkDir;
use xxhash_rust::xxh64::Xxh64;

#[derive(Debug, Clone)]
pub struct FileTask {
    pub source_path: PathBuf,
    pub target_path: PathBuf,
    pub file_name: String,
    pub size: u64,
}

#[derive(Debug, Serialize, Clone, Default)]
#[serde(rename_all = "camelCase")]
pub struct ProgressUpdate {
    pub file_name: String,
    pub percent: u32,
    pub current: u32,
    pub total: u32,
    pub speed: f64,
    pub status: String,
}

#[derive(Debug, Serialize, Clone, Default)]
pub struct Stats {
    pub found: u32,
    pub copied: u32,
    pub skipped: u32,
    pub errors: u32,
}

#[derive(Debug, Serialize, Clone)]
#[serde(rename_all = "camelCase")]
pub struct BackupLog {
    pub message: String,
    pub level: String,
    pub timestamp_ms: u64,
}

impl BackupLog {
    pub fn new(message: impl Into<String>, level: impl Into<String>) -> Self {
        Self {
            message: message.into(),
            level: level.into(),
            timestamp_ms: now_ms(),
        }
    }
}

pub fn now_ms() -> u64 {
    SystemTime::now()
        .duration_since(UNIX_EPOCH)
        .map(|d| d.as_millis() as u64)
        .unwrap_or(0)
}

pub fn scan_files(source: &Path) -> Vec<PathBuf> {
    let mut files = Vec::new();

    for subdir in SOURCE_SUBDIRS {
        let path = source.join(subdir);
        if !path.exists() {
            continue;
        }

        for entry in WalkDir::new(path).into_iter().filter_map(|e| e.ok()) {
            if !entry.file_type().is_file() {
                continue;
            }

            let ext = entry
                .path()
                .extension()
                .map(|e| format!(".{}", e.to_string_lossy().to_lowercase()));

            if let Some(ext) = ext {
                if SUPPORTED_EXTENSIONS.contains(&ext.as_str()) {
                    files.push(entry.path().to_path_buf());
                }
            }
        }
    }

    files
}

pub fn build_file_tasks(files: Vec<PathBuf>, dest: &Path) -> Vec<FileTask> {
    let mut tasks = Vec::with_capacity(files.len());

    for file in files {
        let metadata = match fs::metadata(&file) {
            Ok(v) => v,
            Err(_) => continue,
        };

        let timestamp = metadata
            .created()
            .or_else(|_| metadata.modified())
            .unwrap_or_else(|_| SystemTime::now());

        let created: DateTime<Local> = timestamp.into();
        let file_name = file
            .file_name()
            .map(|v| v.to_string_lossy().to_string())
            .unwrap_or_default();

        let target_dir = dest
            .join(created.format("%Y").to_string())
            .join(created.format("%Y-%m-%d").to_string());

        tasks.push(FileTask {
            source_path: file,
            target_path: target_dir.join(&file_name),
            file_name,
            size: metadata.len(),
        });
    }

    tasks
}

pub fn get_total_size(tasks: &[FileTask]) -> u64 {
    tasks.iter().map(|t| t.size).sum()
}

pub fn get_free_space(path: &Path) -> u64 {
    use sysinfo::Disks;

    let disks = Disks::new_with_refreshed_list();
    for disk in &disks {
        if path.starts_with(disk.mount_point()) {
            return disk.available_space();
        }
    }
    0
}

pub async fn copy_file_with_retry(
    task: &FileTask,
    enable_checksum: bool,
    stop_flag: Arc<AtomicBool>,
    pause_flag: Arc<AtomicBool>,
) -> Result<(u64, String), String> {
    let mut attempt = 0;
    const MAX_RETRIES: u32 = 3;

    loop {
        let src = task.source_path.clone();
        let dst = task.target_path.clone();
        let stop = stop_flag.clone();
        let pause = pause_flag.clone();

        let result = tokio::task::spawn_blocking(move || {
            copy_file_with_checksum_control(&src, &dst, enable_checksum, stop, pause)
        })
        .await
        .map_err(|e| format!("Task join error: {e}"))?;

        match result {
            Ok(val) => return Ok(val),
            Err(e) => {
                if e.contains("Stopped by user") {
                    return Err(e);
                }

                attempt += 1;
                if attempt >= MAX_RETRIES {
                    return Err(format!(
                        "Failed after {MAX_RETRIES} attempts. Last error: {e}"
                    ));
                }

                let delay = Duration::from_secs(2u64.pow(attempt - 1));
                tokio::time::sleep(delay).await;
            }
        }
    }
}

fn copy_file_with_checksum_control(
    src: &Path,
    dst: &Path,
    enable_checksum: bool,
    stop_flag: Arc<AtomicBool>,
    pause_flag: Arc<AtomicBool>,
) -> Result<(u64, String), String> {
    if stop_flag.load(Ordering::SeqCst) {
        return Err("Stopped by user".to_string());
    }

    let parent = dst
        .parent()
        .ok_or_else(|| "Destination parent missing".to_string())?;
    fs::create_dir_all(parent).map_err(|e| e.to_string())?;

    let part_path = PathBuf::from(format!("{}.part", dst.display()));
    if part_path.exists() {
        let _ = fs::remove_file(&part_path);
    }

    let mut fsrc = fs::File::open(src).map_err(|e| e.to_string())?;
    let src_size = fsrc.metadata().map_err(|e| e.to_string())?.len();
    let mut fdst = fs::File::create(&part_path).map_err(|e| e.to_string())?;

    let mut buffer = vec![0u8; COPY_BUFFER_SIZE];
    let mut src_hasher = Xxh64::new(0);
    let mut dst_hasher = Xxh64::new(0);

    loop {
        if stop_flag.load(Ordering::SeqCst) {
            let _ = fs::remove_file(&part_path);
            return Err("Stopped by user".to_string());
        }

        while pause_flag.load(Ordering::SeqCst) {
            std::thread::sleep(Duration::from_millis(120));
            if stop_flag.load(Ordering::SeqCst) {
                let _ = fs::remove_file(&part_path);
                return Err("Stopped by user".to_string());
            }
        }

        let n = fsrc.read(&mut buffer).map_err(|e| e.to_string())?;
        if n == 0 {
            break;
        }

        let chunk = &buffer[..n];
        if enable_checksum {
            src_hasher.update(chunk);
        }

        fdst.write_all(chunk).map_err(|e| e.to_string())?;

        if enable_checksum {
            dst_hasher.update(chunk);
        }
    }

    fdst.flush().map_err(|e| e.to_string())?;
    fdst.sync_all().map_err(|e| e.to_string())?;

    if enable_checksum && src_hasher.digest() != dst_hasher.digest() {
        let _ = fs::remove_file(&part_path);
        return Err("Checksum mismatch".to_string());
    }

    if dst.exists() {
        let _ = fs::remove_file(dst);
    }

    fs::rename(&part_path, dst).map_err(|e| e.to_string())?;

    if enable_checksum {
        Ok((src_size, "Verified".to_string()))
    } else {
        Ok((src_size, "Success".to_string()))
    }
}
