mod config;
mod engine;
mod detector;

use std::path::{PathBuf};
use std::sync::Arc;
use std::sync::atomic::{AtomicBool, Ordering};
use tauri::{AppHandle, Manager, Emitter, State, async_runtime};
use crate::engine::{scan_files, copy_file_with_checksum, Stats, ProgressUpdate};
use crate::detector::SDCardDetector;
use sysinfo::{System};
use serde::Serialize;
use tauri::menu::{MenuBuilder, MenuItemBuilder, MenuEvent};
use tauri::tray::{TrayIconBuilder, TrayIconEvent, MouseButton, MouseButtonState, TrayIcon};

struct AppState {
    stop_flag: Arc<AtomicBool>,
    pause_flag: Arc<AtomicBool>,
    tray_icon: std::sync::Mutex<Option<TrayIcon>>,
}

impl Default for AppState {
    fn default() -> Self {
        Self {
            stop_flag: Arc::new(AtomicBool::new(false)),
            pause_flag: Arc::new(AtomicBool::new(false)),
            tray_icon: std::sync::Mutex::new(None),
        }
    }
}

#[derive(Serialize)]
struct SystemStats {
    cpu: f32,
    ram: f64,
}

#[tauri::command]
async fn get_system_stats() -> SystemStats {
    let mut sys = System::new_all();
    sys.refresh_all();
    
    let cpu_usage = sys.global_cpu_usage();
    let ram_usage = (sys.used_memory() as f64 / sys.total_memory() as f64) * 100.0;
    
    SystemStats {
        cpu: cpu_usage,
        ram: ram_usage,
    }
}

#[tauri::command]
async fn start_backup(
    app: AppHandle,
    source: String,
    dest: String,
    enable_checksum: bool,
    state: State<'_, AppState>,
) -> Result<(), String> {
    let source_path = PathBuf::from(source);
    let dest_path = PathBuf::from(dest);
    
    if !source_path.exists() {
        return Err("Source path does not exist".to_string());
    }
    
    state.stop_flag.store(false, Ordering::SeqCst);
    state.pause_flag.store(false, Ordering::SeqCst);
    
    let stop_flag = state.stop_flag.clone();
    let pause_flag = state.pause_flag.clone();
    
    // Use async_runtime to be safe
    async_runtime::spawn(async move {
        let files = scan_files(&source_path);
        let total = files.len() as u32;
        
        let _ = app.emit("backup-stats", Stats {
            found: total,
            copied: 0,
            skipped: 0,
            errors: 0,
        });
        
        let mut copied = 0;
        let mut skipped = 0;
        let mut errors = 0;
        let mut transferred_bytes = 0;
        let start_time = std::time::Instant::now();
        
        for file in files {
            if stop_flag.load(Ordering::SeqCst) {
                break;
            }
            
            while pause_flag.load(Ordering::SeqCst) {
                tokio::time::sleep(std::time::Duration::from_millis(500)).await;
            }
            
            let file_name = file.file_name().unwrap_or_default().to_string_lossy().to_string();
            
            if let Ok(metadata) = std::fs::metadata(&file) {
                let created: chrono::DateTime<chrono::Local> = metadata.created()
                    .or_else(|_| metadata.modified())
                    .unwrap_or_else(|_| std::time::SystemTime::now())
                    .into();
                    
                let target_dir = dest_path
                    .join(created.format("%Y").to_string())
                    .join(created.format("%Y-%m-%d").to_string());
                let target_path = target_dir.join(&file_name);
                
                let mut should_copy = true;
                if target_path.exists() {
                    if let Ok(target_metadata) = std::fs::metadata(&target_path) {
                        if target_metadata.len() == metadata.len() {
                            skipped += 1;
                            should_copy = false;
                        }
                    }
                }
                
                if should_copy {
                    match copy_file_with_checksum(&file, &target_path, enable_checksum) {
                        Ok((size, status)) => {
                            copied += 1;
                            transferred_bytes += size;
                            
                            let elapsed = start_time.elapsed().as_secs_f64();
                            let speed = (transferred_bytes as f64 / 1024.0 / 1024.0) / elapsed;
                            
                            let _ = app.emit("backup-progress", ProgressUpdate {
                                file_name: file_name.clone(),
                                percent: ((copied + skipped + errors) * 100 / total),
                                current: copied + skipped + errors,
                                total,
                                speed,
                                status,
                            });
                        }
                        Err(e) => {
                            errors += 1;
                            let _ = app.emit("backup-error", format!("{}: {}", file_name, e));
                        }
                    }
                }
            } else {
                errors += 1;
                let _ = app.emit("backup-error", format!("{}: Failed to read metadata", file_name));
            }
            
            let _ = app.emit("backup-stats", Stats {
                found: total,
                copied,
                skipped,
                errors,
            });
        }
        
        let _ = app.emit("backup-finished", ());
    });
    
    Ok(())
}

#[tauri::command]
async fn stop_backup(state: State<'_, AppState>) -> Result<(), String> {
    state.stop_flag.store(true, Ordering::SeqCst);
    Ok(())
}

#[tauri::command]
async fn pause_backup(state: State<'_, AppState>) -> Result<(), String> {
    state.pause_flag.store(true, Ordering::SeqCst);
    Ok(())
}

#[tauri::command]
async fn resume_backup(state: State<'_, AppState>) -> Result<(), String> {
    state.pause_flag.store(false, Ordering::SeqCst);
    Ok(())
}

#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
    tauri::Builder::default()
        .manage(AppState::default())
        .plugin(tauri_plugin_notification::init())
        .plugin(tauri_plugin_dialog::init())
        .plugin(tauri_plugin_fs::init())
        .plugin(tauri_plugin_opener::init())
        .invoke_handler(tauri::generate_handler![
            start_backup,
            stop_backup,
            pause_backup,
            resume_backup,
            get_system_stats
        ])
        .setup(|app| {
            // SD Card Detector
            let detector = SDCardDetector::new(app.handle().clone());
            detector.start();
            
            // System Tray Setup
            let toggle = MenuItemBuilder::with_id("show", "Show Window").build(app)?;
            let quit = MenuItemBuilder::with_id("quit", "Quit").build(app)?;
            let menu = MenuBuilder::new(app).items(&[&toggle, &quit]).build()?;
            
            if let Some(icon) = app.default_window_icon() {
                let tray = TrayIconBuilder::new()
                    .icon(icon.clone())
                    .menu(&menu)
                    .on_menu_event(|app: &AppHandle, event: MenuEvent| match event.id().as_ref() {
                        "show" => {
                            if let Some(window) = app.get_webview_window("main") {
                                let _ = window.show();
                                let _ = window.set_focus();
                            }
                        }
                        "quit" => {
                            app.exit(0);
                        }
                        _ => (),
                    })
                    .on_tray_icon_event(|tray: &TrayIcon, event: TrayIconEvent| {
                        if let TrayIconEvent::Click {
                            button: MouseButton::Left,
                            button_state: MouseButtonState::Up,
                            ..
                        } = event
                        {
                            let app = tray.app_handle();
                            if let Some(window) = app.get_webview_window("main") {
                                let _ = window.show();
                                let _ = window.set_focus();
                            }
                        }
                    })
                    .build(app)?;
                
                // Store tray in state to prevent it from being dropped
                let state = app.state::<AppState>();
                {
                    let mut tray_slot = state.tray_icon.lock().unwrap();
                    *tray_slot = Some(tray);
                }
            }
                
            Ok(())
        })
        .run(tauri::generate_context!())
        .expect("error while running tauri application");
}
