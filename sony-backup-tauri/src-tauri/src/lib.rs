mod config;
mod engine;
mod detector;

use std::path::{PathBuf};
use std::sync::Arc;
use std::sync::atomic::{AtomicBool, AtomicU32, AtomicU64, Ordering};
use tokio::sync::Semaphore;
use tauri::{AppHandle, Manager, Emitter, State, async_runtime};
use crate::engine::{scan_files, copy_file_with_retry, Stats, ProgressUpdate, get_total_size, get_free_space};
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
        
        // Pre-flight check: Disk space
        let total_size = get_total_size(&files);
        let free_space = get_free_space(&dest_path);
        
        if free_space < total_size {
             let _ = app.emit("backup-error", format!("Insufficient space. Required: {:.2} GB, Available: {:.2} GB", total_size as f64 / 1024.0 / 1024.0 / 1024.0, free_space as f64 / 1024.0 / 1024.0 / 1024.0));
             let _ = app.emit("backup-finished", ());
             return;
        }

        let _ = app.emit("backup-stats", Stats {
            found: total,
            copied: 0,
            skipped: 0,
            errors: 0,
        });
        
        let copied = Arc::new(AtomicU32::new(0));
        let skipped = Arc::new(AtomicU32::new(0));
        let errors = Arc::new(AtomicU32::new(0));
        let transferred_bytes = Arc::new(AtomicU64::new(0));
        let start_time = std::time::Instant::now();
        
        // Limit concurrency to number of logical cores
        let max_threads = std::thread::available_parallelism()
            .map(|n| n.get())
            .unwrap_or(4);
        let semaphore = Arc::new(Semaphore::new(max_threads));
        let mut tasks = Vec::new();

        for file in files {
            if stop_flag.load(Ordering::SeqCst) {
                break;
            }
            
            while pause_flag.load(Ordering::SeqCst) {
                tokio::time::sleep(std::time::Duration::from_millis(500)).await;
            }
            
            // Acquire permit to limit concurrency
            let permit = match semaphore.clone().acquire_owned().await {
                Ok(p) => p,
                Err(_) => break,
            };

            let app = app.clone();
            let dest_path = dest_path.clone();
            let copied = copied.clone();
            let skipped = skipped.clone();
            let errors = errors.clone();
            let transferred_bytes = transferred_bytes.clone();
            let stop_flag = stop_flag.clone();
            
            let task = tokio::spawn(async move {
                // Check stop flag again inside task
                if stop_flag.load(Ordering::SeqCst) {
                    drop(permit);
                    return;
                }

                let file_name = file.file_name().unwrap_or_default().to_string_lossy().to_string();
                let mut status_msg = String::new();
                let mut update_needed = false;
            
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
                                skipped.fetch_add(1, Ordering::SeqCst);
                                should_copy = false;
                                status_msg = "Skipped".to_string();
                                update_needed = true;
                            }
                        }
                    }
                    
                    if should_copy {
                        match copy_file_with_retry(file, target_path, enable_checksum).await {
                            Ok((size, status)) => {
                                copied.fetch_add(1, Ordering::SeqCst);
                                transferred_bytes.fetch_add(size, Ordering::SeqCst);
                                status_msg = status;
                                update_needed = true;
                            }
                            Err(e) => {
                                errors.fetch_add(1, Ordering::SeqCst);
                                let _ = app.emit("backup-error", format!("{}: {}", file_name, e));
                                update_needed = true;
                            }
                        }
                    }
                } else {
                    errors.fetch_add(1, Ordering::SeqCst);
                    let _ = app.emit("backup-error", format!("{}: Failed to read metadata", file_name));
                    update_needed = true;
                }
                
                if update_needed {
                    let c = copied.load(Ordering::SeqCst);
                    let s = skipped.load(Ordering::SeqCst);
                    let e = errors.load(Ordering::SeqCst);
                    let b = transferred_bytes.load(Ordering::SeqCst);
                    
                    let elapsed = start_time.elapsed().as_secs_f64();
                    let speed = if elapsed > 0.0 { (b as f64 / 1024.0 / 1024.0) / elapsed } else { 0.0 };
                    
                    let _ = app.emit("backup-progress", ProgressUpdate {
                        file_name: file_name.clone(),
                        percent: ((c + s + e) * 100 / total),
                        current: c + s + e,
                        total,
                        speed,
                        status: status_msg,
                    });
                    
                    let _ = app.emit("backup-stats", Stats {
                        found: total,
                        copied: c,
                        skipped: s,
                        errors: e,
                    });
                }
                
                drop(permit);
            });
            
            tasks.push(task);
        }
        
        // Wait for all tasks to complete
        for task in tasks {
            let _ = task.await;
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
