use crate::config::{COPY_BUFFER_SIZE, SOURCE_SUBDIRS, SUPPORTED_EXTENSIONS};
use chrono::{DateTime, Local};
use serde::{Deserialize, Serialize};
use serde_json::Value;
use std::fs;
use std::io::{Read, Write};
use std::path::{Path, PathBuf};
use std::sync::atomic::{AtomicBool, Ordering};
use std::sync::Arc;
use std::time::{Duration, SystemTime, UNIX_EPOCH};
use walkdir::WalkDir;
use xxhash_rust::xxh64::Xxh64;

#[derive(Debug, Clone)]
pub struct FileTask {
    pub source_path: PathBuf,
    pub target_path: PathBuf,
    pub file_name: String,
    pub size: u64,
    pub modified_ms: u64,
}

#[derive(Debug, Serialize, Clone, Copy, PartialEq, Eq)]
#[serde(rename_all = "snake_case")]
pub enum ProgressStatus {
    Scanning,
    Running,
    Paused,
    Stopping,
    Finished,
    Failed,
}

#[derive(Debug, Serialize, Clone)]
#[serde(rename_all = "camelCase")]
pub struct ProgressUpdate {
    pub file_name: String,
    pub percent: u32,
    pub current: u32,
    pub total: u32,
    pub speed: f64,
    pub status: ProgressStatus,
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
    #[serde(skip_serializing_if = "Option::is_none")]
    pub code: Option<String>,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub meta: Option<Value>,
}

#[derive(Debug, Clone, Copy, Deserialize, Serialize, PartialEq, Eq, Default)]
#[serde(rename_all = "snake_case")]
pub enum ConflictPolicy {
    #[default]
    RenameWithCounter,
    Overwrite,
    Skip,
}

#[derive(Debug, Clone, Copy, Deserialize, Serialize, PartialEq, Eq, Default)]
#[serde(rename_all = "snake_case")]
pub enum SkipPolicy {
    #[default]
    SizeMtime,
    SizeOnly,
    Checksum,
}

#[derive(Debug, Clone, Copy, Deserialize, Serialize, PartialEq, Eq, Default)]
#[serde(rename_all = "snake_case")]
pub enum VerifyMode {
    #[default]
    ReadBackHash,
    StreamOnly,
}

impl BackupLog {
    pub fn with_code(
        message: impl Into<String>,
        level: impl Into<String>,
        code: impl Into<String>,
        meta: Value,
    ) -> Self {
        Self {
            message: message.into(),
            level: level.into(),
            timestamp_ms: now_ms(),
            code: Some(code.into()),
            meta: Some(meta),
        }
    }
}

pub fn now_ms() -> u64 {
    SystemTime::now()
        .duration_since(UNIX_EPOCH)
        .map(|d| d.as_millis() as u64)
        .unwrap_or(0)
}

fn system_time_to_ms(value: SystemTime) -> u64 {
    value
        .duration_since(UNIX_EPOCH)
        .map(|d| d.as_millis() as u64)
        .unwrap_or(0)
}

fn mtime_tolerant_eq(left_ms: u64, right_ms: u64) -> bool {
    const MTIME_TOLERANCE_MS: u64 = 2_000;
    left_ms.abs_diff(right_ms) <= MTIME_TOLERANCE_MS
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
            modified_ms: metadata
                .modified()
                .map(system_time_to_ms)
                .unwrap_or_else(|_| now_ms()),
        });
    }

    tasks
}

pub fn get_total_size(tasks: &[FileTask]) -> u64 {
    tasks.iter().map(|t| t.size).sum()
}

fn split_name_ext(file_name: &str) -> (String, String) {
    let path = Path::new(file_name);
    let stem = path
        .file_stem()
        .map(|v| v.to_string_lossy().to_string())
        .unwrap_or_else(|| file_name.to_string());
    let ext = path
        .extension()
        .map(|v| format!(".{}", v.to_string_lossy()))
        .unwrap_or_default();
    (stem, ext)
}

pub fn resolve_target_path(task: &FileTask, policy: ConflictPolicy) -> Option<PathBuf> {
    let base = task.target_path.clone();
    if !base.exists() {
        return Some(base);
    }

    match policy {
        ConflictPolicy::Overwrite => Some(base),
        ConflictPolicy::Skip => None,
        ConflictPolicy::RenameWithCounter => {
            let parent = base.parent()?.to_path_buf();
            let file_name = base.file_name()?.to_string_lossy().to_string();
            let (stem, ext) = split_name_ext(&file_name);
            for index in 1..=10_000 {
                let candidate_name = format!("{stem} ({index}){ext}");
                let candidate = parent.join(candidate_name);
                if !candidate.exists() {
                    return Some(candidate);
                }
            }
            None
        }
    }
}

pub fn compute_file_hash(path: &Path) -> Result<u64, String> {
    let mut file = fs::File::open(path).map_err(|e| e.to_string())?;
    let mut hasher = Xxh64::new(0);
    let mut buffer = vec![0_u8; COPY_BUFFER_SIZE];

    loop {
        let n = file.read(&mut buffer).map_err(|e| e.to_string())?;
        if n == 0 {
            break;
        }
        hasher.update(&buffer[..n]);
    }

    Ok(hasher.digest())
}

fn compute_file_hash_with_control(
    path: &Path,
    stop_flag: Arc<AtomicBool>,
    pause_flag: Arc<AtomicBool>,
) -> Result<u64, String> {
    let mut file = fs::File::open(path).map_err(|e| e.to_string())?;
    let mut hasher = Xxh64::new(0);
    let mut buffer = vec![0_u8; COPY_BUFFER_SIZE];

    loop {
        if stop_flag.load(Ordering::SeqCst) {
            return Err("Stopped by user".to_string());
        }

        while pause_flag.load(Ordering::SeqCst) {
            std::thread::sleep(Duration::from_millis(120));
            if stop_flag.load(Ordering::SeqCst) {
                return Err("Stopped by user".to_string());
            }
        }

        let n = file.read(&mut buffer).map_err(|e| e.to_string())?;
        if n == 0 {
            break;
        }
        hasher.update(&buffer[..n]);
    }

    Ok(hasher.digest())
}

pub fn should_skip_existing(
    task: &FileTask,
    existing: &Path,
    skip_policy: SkipPolicy,
    enable_checksum: bool,
) -> Result<bool, String> {
    let existing_meta = fs::metadata(existing).map_err(|e| e.to_string())?;
    let existing_size = existing_meta.len();
    let existing_mtime_ms = existing_meta
        .modified()
        .map(system_time_to_ms)
        .unwrap_or_default();

    let base_match = match skip_policy {
        SkipPolicy::SizeOnly => existing_size == task.size,
        SkipPolicy::SizeMtime => {
            existing_size == task.size && mtime_tolerant_eq(existing_mtime_ms, task.modified_ms)
        }
        SkipPolicy::Checksum => true,
    };

    if !base_match {
        return Ok(false);
    }

    let need_checksum = enable_checksum || skip_policy == SkipPolicy::Checksum;
    if !need_checksum {
        return Ok(true);
    }

    let src_hash = compute_file_hash(&task.source_path)?;
    let dst_hash = compute_file_hash(existing)?;
    Ok(src_hash == dst_hash)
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
    verify_mode: VerifyMode,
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
            copy_file_with_checksum_control(&src, &dst, enable_checksum, verify_mode, stop, pause)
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
    verify_mode: VerifyMode,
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
    let mut dst_stream_hasher = Xxh64::new(0);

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

        if enable_checksum && matches!(verify_mode, VerifyMode::StreamOnly) {
            dst_stream_hasher.update(chunk);
        }
    }

    fdst.flush().map_err(|e| e.to_string())?;
    fdst.sync_all().map_err(|e| e.to_string())?;

    if enable_checksum {
        let src_digest = src_hasher.digest();
        let dst_digest = match verify_mode {
            VerifyMode::StreamOnly => dst_stream_hasher.digest(),
            VerifyMode::ReadBackHash => {
                compute_file_hash_with_control(&part_path, stop_flag.clone(), pause_flag.clone())?
            }
        };

        if src_digest != dst_digest {
            let _ = fs::remove_file(&part_path);
            return Err("Checksum mismatch".to_string());
        }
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

#[cfg(test)]
mod tests {
    use super::*;
    use std::fs::File;
    use tempfile::tempdir;

    #[test]
    fn rename_policy_picks_next_available_slot() {
        let dir = tempdir().expect("tempdir");
        let target = dir.path().join("IMG_0001.JPG");
        File::create(&target).expect("create target");
        File::create(dir.path().join("IMG_0001 (1).JPG")).expect("create target2");

        let task = FileTask {
            source_path: dir.path().join("source.JPG"),
            target_path: target,
            file_name: "IMG_0001.JPG".to_string(),
            size: 0,
            modified_ms: now_ms(),
        };

        let resolved =
            resolve_target_path(&task, ConflictPolicy::RenameWithCounter).expect("must resolve");
        assert_eq!(
            resolved.file_name().and_then(|v| v.to_str()),
            Some("IMG_0001 (2).JPG")
        );
    }

    #[test]
    fn size_mtime_skip_respects_mtime_tolerance() {
        let dir = tempdir().expect("tempdir");
        let src = dir.path().join("src.bin");
        let dst = dir.path().join("dst.bin");

        fs::write(&src, b"abcdef").expect("write src");
        fs::write(&dst, b"abcdef").expect("write dst");

        let src_meta = fs::metadata(&src).expect("meta");
        let modified_ms = src_meta
            .modified()
            .map(system_time_to_ms)
            .unwrap_or_else(|_| now_ms());

        let task = FileTask {
            source_path: src.clone(),
            target_path: dst.clone(),
            file_name: "x.bin".to_string(),
            size: src_meta.len(),
            modified_ms: modified_ms.saturating_add(1_000),
        };

        let skipped = should_skip_existing(&task, &dst, SkipPolicy::SizeMtime, false)
            .expect("should_skip_existing");
        assert!(skipped);
    }

    #[test]
    fn checksum_skip_detects_different_content() {
        let dir = tempdir().expect("tempdir");
        let src = dir.path().join("src.bin");
        let dst = dir.path().join("dst.bin");

        fs::write(&src, b"aaaaaa").expect("write src");
        fs::write(&dst, b"bbbbbb").expect("write dst");

        let src_meta = fs::metadata(&src).expect("meta");
        let task = FileTask {
            source_path: src.clone(),
            target_path: dst.clone(),
            file_name: "x.bin".to_string(),
            size: src_meta.len(),
            modified_ms: src_meta
                .modified()
                .map(system_time_to_ms)
                .unwrap_or_else(|_| now_ms()),
        };

        let skipped = should_skip_existing(&task, &dst, SkipPolicy::SizeOnly, true)
            .expect("should_skip_existing");
        assert!(!skipped);
    }
}
