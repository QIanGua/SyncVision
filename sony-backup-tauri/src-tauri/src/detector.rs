use std::path::{Path, PathBuf};
use std::time::Duration;
use crate::config::{SOURCE_SUBDIRS, SUPPORTED_EXTENSIONS};
use tauri::{AppHandle, Emitter, async_runtime};
use walkdir::WalkDir;

pub struct SDCardDetector {
    app_handle: AppHandle,
}

impl SDCardDetector {
    pub fn new(app_handle: AppHandle) -> Self {
        Self { app_handle }
    }

    pub fn start(&self) {
        let app = self.app_handle.clone();
        // Use tauri's async runtime instead of raw tokio::spawn
        async_runtime::spawn(async move {
            let mut last_detected_cards: Vec<String> = Vec::new();
            
            loop {
                let current_volumes = get_current_volumes();
                let mut current_sony_cards = Vec::new();
                
                for vol in &current_volumes {
                    if is_sony_card(vol) {
                        let vol_str = vol.to_string_lossy().to_string();
                        current_sony_cards.push(vol_str);
                    }
                }
                
                // Sort to ensure consistent comparison
                current_sony_cards.sort();
                
                // Only emit if the list has changed to avoid flooding the frontend
                if current_sony_cards != last_detected_cards {
                    // Emit the full list of detected cards
                    let _ = app.emit("sd-cards-update", current_sony_cards.clone());
                    last_detected_cards = current_sony_cards;
                }
                
                // Use tokio's sleep but it's compatible with tauri's runtime
                tokio::time::sleep(Duration::from_secs(2)).await;
            }
        });
    }
}

fn get_current_volumes() -> Vec<PathBuf> {
    let mut volumes = Vec::new();
    #[cfg(target_os = "macos")]
    {
        if let Ok(entries) = std::fs::read_dir("/Volumes") {
            for entry in entries.filter_map(|e| e.ok()) {
                if entry.file_type().map(|t| t.is_dir()).unwrap_or(false) {
                    volumes.push(entry.path());
                }
            }
        }
    }
    #[cfg(target_os = "windows")]
    {
        // Simple Windows drive detection
        for letter in b'D'..=b'Z' {
            let drive = format!("{}:\\", letter as char);
            if Path::new(&drive).exists() {
                volumes.push(PathBuf::from(drive));
            }
        }
    }
    volumes
}

fn is_sony_card(volume_path: &Path) -> bool {
    for subdir in SOURCE_SUBDIRS {
        let path = volume_path.join(subdir);
        if path.exists() && path.is_dir() {
            // Check for actual media files to confirm
            for entry in WalkDir::new(&path).max_depth(3).into_iter().filter_map(|e| e.ok()) {
                if entry.file_type().is_file() {
                    if let Some(ext) = entry.path().extension() {
                        let ext_str = format!(".{}", ext.to_string_lossy().to_lowercase());
                        if SUPPORTED_EXTENSIONS.contains(&ext_str.as_str()) {
                            return true;
                        }
                    }
                }
            }
        }
    }
    false
}
