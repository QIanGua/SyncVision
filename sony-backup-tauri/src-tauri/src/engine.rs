use crate::config::{COPY_BUFFER_SIZE, SOURCE_SUBDIRS, SUPPORTED_EXTENSIONS};
use serde::Serialize;
use std::fs;
use std::io::{Read, Write};
use std::path::{Path, PathBuf};
use walkdir::WalkDir;
use xxhash_rust::xxh64::Xxh64;

#[derive(Debug, Serialize, Clone)]
pub struct ProgressUpdate {
    pub file_name: String,
    pub percent: u32,
    pub current: u32,
    pub total: u32,
    pub speed: f64,
    pub status: String,
}

#[derive(Debug, Serialize, Clone)]
pub struct Stats {
    pub found: u32,
    pub copied: u32,
    pub skipped: u32,
    pub errors: u32,
}

pub fn scan_files(source: &Path) -> Vec<PathBuf> {
    let mut files = Vec::new();
    for subdir in SOURCE_SUBDIRS {
        let path = source.join(subdir);
        if !path.exists() {
            continue;
        }
        for entry in WalkDir::new(path).into_iter().filter_map(|e| e.ok()) {
            if entry.file_type().is_file() {
                if let Some(ext) = entry.path().extension() {
                    let ext_str = format!(".{}", ext.to_string_lossy().to_lowercase());
                    if SUPPORTED_EXTENSIONS.contains(&ext_str.as_str()) {
                        files.push(entry.path().to_path_buf());
                    }
                }
            }
        }
    }
    files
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

pub fn copy_file_with_checksum(
    src: &Path,
    dst: &Path,
    enable_checksum: bool,
) -> Result<(u64, String), String> {
    if let Some(parent) = dst.parent() {
        fs::create_dir_all(parent).map_err(|e| e.to_string())?;
    }

    let mut fsrc = fs::File::open(src).map_err(|e| e.to_string())?;
    let src_size = fsrc.metadata().map_err(|e| e.to_string())?.len();
    let mut fdst = fs::File::create(dst).map_err(|e| e.to_string())?;

    let mut buffer = vec![0u8; COPY_BUFFER_SIZE];
    let mut src_hasher = Xxh64::new(0);
    let mut dst_hasher = Xxh64::new(0);

    loop {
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

    if enable_checksum {
        if src_hasher.digest() != dst_hasher.digest() {
            return Err("Checksum mismatch".to_string());
        }
        return Ok((src_size, "Verified".to_string()));
    }

    Ok((src_size, "Success".to_string()))
}
