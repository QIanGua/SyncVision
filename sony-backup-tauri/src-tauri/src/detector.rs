use crate::config::{SOURCE_SUBDIRS, SUPPORTED_EXTENSIONS};
use crate::engine::now_ms;
use serde::Serialize;
use std::collections::HashMap;
use std::path::{Path, PathBuf};
use std::time::Duration;
use tauri::{async_runtime, AppHandle, Emitter};
use walkdir::WalkDir;

#[derive(Debug, Serialize, Clone, PartialEq, Eq)]
#[serde(rename_all = "camelCase")]
pub struct SDCardInfo {
    pub path: String,
    pub label: String,
    pub is_sony: bool,
    pub last_seen_ms: u64,
}

pub struct SDCardDetector {
    app_handle: AppHandle,
}

impl SDCardDetector {
    pub fn new(app_handle: AppHandle) -> Self {
        Self { app_handle }
    }

    pub fn start(&self) {
        let app = self.app_handle.clone();

        async_runtime::spawn(async move {
            let mut cache: HashMap<String, SDCardInfo> = HashMap::new();
            let mut last_volumes: Vec<String> = Vec::new();
            let mut last_emitted: Vec<SDCardInfo> = Vec::new();
            let mut refresh_tick = 0_u64;

            loop {
                let volumes = get_current_volumes();
                let mut volume_keys: Vec<String> = volumes
                    .iter()
                    .map(|v| v.to_string_lossy().to_string())
                    .collect();
                volume_keys.sort();

                let changed = volume_keys != last_volumes;
                let should_revalidate = changed || refresh_tick.is_multiple_of(5);
                let now = now_ms();

                for volume in &volumes {
                    let path = volume.to_string_lossy().to_string();
                    let label = friendly_label(volume);

                    let is_sony = if should_revalidate {
                        let deep_scan = !cache.contains_key(&path);
                        is_sony_card(volume, deep_scan)
                    } else {
                        cache.get(&path).map(|c| c.is_sony).unwrap_or(false)
                    };

                    cache.insert(
                        path.clone(),
                        SDCardInfo {
                            path,
                            label,
                            is_sony,
                            last_seen_ms: now,
                        },
                    );
                }

                cache.retain(|key, _| volume_keys.binary_search(key).is_ok());

                let mut sony_cards: Vec<SDCardInfo> =
                    cache.values().filter(|v| v.is_sony).cloned().collect();
                sony_cards.sort_by(|a, b| a.path.cmp(&b.path));

                if sony_cards != last_emitted {
                    let _ = app.emit("sd-cards-update", sony_cards.clone());
                    last_emitted = sony_cards;
                }

                last_volumes = volume_keys;
                refresh_tick = refresh_tick.saturating_add(1);

                let sleep_secs = if cache.is_empty() { 6 } else { 2 };
                tokio::time::sleep(Duration::from_secs(sleep_secs)).await;
            }
        });
    }
}

fn friendly_label(path: &Path) -> String {
    #[cfg(target_os = "windows")]
    {
        if let Some(drive) = path.to_string_lossy().chars().next() {
            return format!("Drive {drive}");
        }
    }

    path.file_name()
        .map(|v| v.to_string_lossy().to_string())
        .unwrap_or_else(|| path.to_string_lossy().to_string())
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
        for letter in b'D'..=b'Z' {
            let drive = format!("{}:\\", letter as char);
            if Path::new(&drive).exists() {
                volumes.push(PathBuf::from(drive));
            }
        }
    }

    #[cfg(all(not(target_os = "macos"), not(target_os = "windows")))]
    {
        if let Ok(entries) = std::fs::read_dir("/media") {
            for entry in entries.filter_map(|e| e.ok()) {
                if entry.file_type().map(|t| t.is_dir()).unwrap_or(false) {
                    volumes.push(entry.path());
                }
            }
        }
    }

    volumes.sort();
    volumes
}

fn is_sony_card(volume_path: &Path, deep_scan: bool) -> bool {
    for subdir in SOURCE_SUBDIRS {
        let path = volume_path.join(subdir);
        if !path.is_dir() {
            continue;
        }

        if !deep_scan {
            return true;
        }

        for entry in WalkDir::new(&path)
            .max_depth(3)
            .into_iter()
            .filter_map(|e| e.ok())
        {
            if !entry.file_type().is_file() {
                continue;
            }

            if let Some(ext) = entry.path().extension() {
                let ext_str = format!(".{}", ext.to_string_lossy().to_lowercase());
                if SUPPORTED_EXTENSIONS.contains(&ext_str.as_str()) {
                    return true;
                }
            }
        }
    }

    false
}
