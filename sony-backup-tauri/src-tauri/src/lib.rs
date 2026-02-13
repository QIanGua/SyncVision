mod config;
mod detector;
mod engine;

use crate::config::{
    COPY_BUFFER_SIZE, WORKER_QUEUE_CAPACITY, normalize_telemetry_interval, normalize_workers,
};
use crate::detector::SDCardDetector;
use crate::engine::{
    BackupLog, FileTask, ProgressUpdate, Stats, build_file_tasks, copy_file_with_retry,
    get_free_space, get_total_size, scan_files,
};
use serde::{Deserialize, Serialize};
use std::path::PathBuf;
use std::sync::Arc;
use std::sync::atomic::{AtomicBool, AtomicU32, AtomicU64, Ordering};
use std::time::{Duration, Instant};
use tauri::menu::{MenuBuilder, MenuEvent, MenuItemBuilder};
use tauri::tray::{MouseButton, MouseButtonState, TrayIcon, TrayIconBuilder, TrayIconEvent};
use tauri::{AppHandle, Emitter, Manager, State, async_runtime};
use tokio::sync::{Mutex as AsyncMutex, mpsc};

#[derive(Default)]
struct RuntimeState {
    is_running: bool,
    session_id: u64,
    last_error: Option<String>,
    max_workers: usize,
    telemetry_interval_ms: u64,
}

struct AppState {
    stop_flag: Arc<AtomicBool>,
    pause_flag: Arc<AtomicBool>,
    runtime: Arc<std::sync::Mutex<RuntimeState>>,
    tray_icon: std::sync::Mutex<Option<TrayIcon>>,
}

impl Default for AppState {
    fn default() -> Self {
        Self {
            stop_flag: Arc::new(AtomicBool::new(false)),
            pause_flag: Arc::new(AtomicBool::new(false)),
            runtime: Arc::new(std::sync::Mutex::new(RuntimeState {
                max_workers: normalize_workers(None),
                telemetry_interval_ms: normalize_telemetry_interval(None),
                ..Default::default()
            })),
            tray_icon: std::sync::Mutex::new(None),
        }
    }
}

#[derive(Debug, Deserialize)]
#[serde(rename_all = "camelCase")]
struct StartBackupRequest {
    source: String,
    dest: String,
    enable_checksum: bool,
    max_workers: Option<usize>,
    telemetry_interval_ms: Option<u64>,
}

#[derive(Debug, Serialize, Clone)]
#[serde(rename_all = "camelCase")]
struct BackupStateEvent {
    session_id: u64,
    state: String,
    message: Option<String>,
    last_error: Option<String>,
}

#[derive(Debug, Serialize, Clone)]
#[serde(rename_all = "camelCase")]
struct BackupTelemetryEvent {
    session_id: u64,
    progress: ProgressUpdate,
    stats: Stats,
    logs: Vec<BackupLog>,
    scan_ms: u64,
    copy_ms: u64,
    emit_count: u64,
}

#[derive(Debug, Serialize)]
#[serde(rename_all = "camelCase")]
struct RuntimeProfile {
    max_workers: usize,
    copy_buffer_mb: f64,
    telemetry_interval_ms: u64,
}

async fn push_log(log_buffer: &Arc<AsyncMutex<Vec<BackupLog>>>, log: BackupLog) {
    let mut logs = log_buffer.lock().await;
    logs.push(log);
}

fn emit_state(
    app: &AppHandle,
    session_id: u64,
    state: &str,
    message: Option<String>,
    last_error: Option<String>,
) {
    let payload = BackupStateEvent {
        session_id,
        state: state.to_string(),
        message,
        last_error,
    };
    let _ = app.emit("backup-state", payload);
}

fn update_runtime_on_finish(
    runtime: &Arc<std::sync::Mutex<RuntimeState>>,
    session_id: u64,
    last_error: Option<String>,
) {
    if let Ok(mut state) = runtime.lock() {
        if state.session_id == session_id {
            state.is_running = false;
            state.last_error = last_error;
        }
    }
}

async fn run_backup_session(
    app: AppHandle,
    runtime: Arc<std::sync::Mutex<RuntimeState>>,
    stop_flag: Arc<AtomicBool>,
    pause_flag: Arc<AtomicBool>,
    request: StartBackupRequest,
    session_id: u64,
    max_workers: usize,
    telemetry_interval_ms: u64,
) {
    let source_path = PathBuf::from(&request.source);
    let dest_path = PathBuf::from(&request.dest);

    let total_found = Arc::new(AtomicU32::new(0));
    let copied = Arc::new(AtomicU32::new(0));
    let skipped = Arc::new(AtomicU32::new(0));
    let errors = Arc::new(AtomicU32::new(0));
    let transferred_bytes = Arc::new(AtomicU64::new(0));
    let emit_count = Arc::new(AtomicU64::new(0));
    let telemetry_done = Arc::new(AtomicBool::new(false));
    let latest_file = Arc::new(AsyncMutex::new(String::new()));
    let log_buffer = Arc::new(AsyncMutex::new(Vec::<BackupLog>::new()));

    let scan_started_at = Instant::now();
    let raw_files = scan_files(&source_path);
    let tasks = build_file_tasks(raw_files, &dest_path);
    let scan_ms = scan_started_at.elapsed().as_millis() as u64;

    total_found.store(tasks.len() as u32, Ordering::SeqCst);

    push_log(
        &log_buffer,
        BackupLog::new(format!("Scan complete: {} files", tasks.len()), "info"),
    )
    .await;

    if tasks.is_empty() {
        let progress = ProgressUpdate {
            file_name: String::new(),
            percent: 100,
            current: 0,
            total: 0,
            speed: 0.0,
            status: "No files".to_string(),
        };

        let stats = Stats {
            found: 0,
            copied: 0,
            skipped: 0,
            errors: 0,
        };

        let logs = {
            let mut guard = log_buffer.lock().await;
            std::mem::take(&mut *guard)
        };

        let _ = app.emit(
            "backup-telemetry",
            BackupTelemetryEvent {
                session_id,
                progress,
                stats,
                logs,
                scan_ms,
                copy_ms: 0,
                emit_count: 1,
            },
        );

        emit_state(
            &app,
            session_id,
            "finished",
            Some("No transferable media files found.".to_string()),
            None,
        );
        update_runtime_on_finish(&runtime, session_id, None);
        return;
    }

    let total_bytes = get_total_size(&tasks);
    let free_space = get_free_space(&dest_path);
    if free_space < total_bytes {
        let required_gb = total_bytes as f64 / 1024.0 / 1024.0 / 1024.0;
        let free_gb = free_space as f64 / 1024.0 / 1024.0 / 1024.0;
        let message = format!(
            "Insufficient space. Required {:.2} GB, available {:.2} GB",
            required_gb, free_gb
        );

        push_log(&log_buffer, BackupLog::new(message.clone(), "error")).await;

        let logs = {
            let mut guard = log_buffer.lock().await;
            std::mem::take(&mut *guard)
        };

        let _ = app.emit(
            "backup-telemetry",
            BackupTelemetryEvent {
                session_id,
                progress: ProgressUpdate {
                    file_name: String::new(),
                    percent: 0,
                    current: 0,
                    total: tasks.len() as u32,
                    speed: 0.0,
                    status: "Failed".to_string(),
                },
                stats: Stats {
                    found: tasks.len() as u32,
                    copied: 0,
                    skipped: 0,
                    errors: 1,
                },
                logs,
                scan_ms,
                copy_ms: 0,
                emit_count: 1,
            },
        );

        emit_state(&app, session_id, "failed", Some(message.clone()), Some(message.clone()));
        update_runtime_on_finish(&runtime, session_id, Some(message));
        return;
    }

    let copy_started_at = Instant::now();

    let telemetry_app = app.clone();
    let telemetry_total = tasks.len() as u32;
    let telemetry_copied = copied.clone();
    let telemetry_skipped = skipped.clone();
    let telemetry_errors = errors.clone();
    let telemetry_bytes = transferred_bytes.clone();
    let telemetry_emit_count = emit_count.clone();
    let telemetry_latest_file = latest_file.clone();
    let telemetry_log_buffer = log_buffer.clone();
    let telemetry_done_flag = telemetry_done.clone();

    let telemetry_task = async_runtime::spawn(async move {
        let transfer_started = Instant::now();
        loop {
            let c = telemetry_copied.load(Ordering::SeqCst);
            let s = telemetry_skipped.load(Ordering::SeqCst);
            let e = telemetry_errors.load(Ordering::SeqCst);
            let current = c + s + e;
            let total = telemetry_total;

            let elapsed = transfer_started.elapsed().as_secs_f64();
            let copied_bytes = telemetry_bytes.load(Ordering::SeqCst);
            let speed = if elapsed > 0.0 {
                (copied_bytes as f64 / 1024.0 / 1024.0) / elapsed
            } else {
                0.0
            };

            let file_name = telemetry_latest_file.lock().await.clone();

            let logs = {
                let mut guard = telemetry_log_buffer.lock().await;
                std::mem::take(&mut *guard)
            };

            let count = telemetry_emit_count.fetch_add(1, Ordering::SeqCst) + 1;

            let progress = ProgressUpdate {
                file_name,
                percent: if total > 0 {
                    ((current * 100) / total).min(100)
                } else {
                    0
                },
                current,
                total,
                speed,
                status: if e > 0 { "RunningWithErrors".into() } else { "Running".into() },
            };

            let stats = Stats {
                found: total,
                copied: c,
                skipped: s,
                errors: e,
            };

            let copy_ms = copy_started_at.elapsed().as_millis() as u64;
            let _ = telemetry_app.emit(
                "backup-telemetry",
                BackupTelemetryEvent {
                    session_id,
                    progress,
                    stats,
                    logs: logs.clone(),
                    scan_ms,
                    copy_ms,
                    emit_count: count,
                },
            );

            if telemetry_done_flag.load(Ordering::SeqCst)
                && current >= total
                && logs.is_empty()
            {
                break;
            }

            tokio::time::sleep(Duration::from_millis(telemetry_interval_ms)).await;
        }
    });

    let mut worker_senders = Vec::with_capacity(max_workers);
    let mut worker_tasks = Vec::with_capacity(max_workers);

    for worker_id in 0..max_workers {
        let (tx, mut rx) = mpsc::channel::<FileTask>(WORKER_QUEUE_CAPACITY);
        worker_senders.push(tx);

        let worker_stop = stop_flag.clone();
        let worker_pause = pause_flag.clone();
        let worker_copied = copied.clone();
        let worker_skipped = skipped.clone();
        let worker_errors = errors.clone();
        let worker_bytes = transferred_bytes.clone();
        let worker_latest_file = latest_file.clone();
        let worker_logs = log_buffer.clone();
        let enable_checksum = request.enable_checksum;

        let task = async_runtime::spawn(async move {
            while let Some(task) = rx.recv().await {
                if worker_stop.load(Ordering::SeqCst) {
                    break;
                }

                {
                    let mut current_file = worker_latest_file.lock().await;
                    *current_file = task.file_name.clone();
                }

                if task.target_path.exists() {
                    let existing_size = std::fs::metadata(&task.target_path).map(|m| m.len()).ok();
                    if existing_size == Some(task.size) {
                        worker_skipped.fetch_add(1, Ordering::SeqCst);
                        push_log(
                            &worker_logs,
                            BackupLog::new(
                                format!("[W{worker_id}] Skipped {}", task.file_name),
                                "warn",
                            ),
                        )
                        .await;
                        continue;
                    }
                }

                match copy_file_with_retry(
                    &task,
                    enable_checksum,
                    worker_stop.clone(),
                    worker_pause.clone(),
                )
                .await
                {
                    Ok((size, status)) => {
                        worker_copied.fetch_add(1, Ordering::SeqCst);
                        worker_bytes.fetch_add(size, Ordering::SeqCst);
                        push_log(
                            &worker_logs,
                            BackupLog::new(
                                format!("[W{worker_id}] {} [{status}]", task.file_name),
                                "success",
                            ),
                        )
                        .await;
                    }
                    Err(e) => {
                        if e.contains("Stopped by user") {
                            break;
                        }
                        worker_errors.fetch_add(1, Ordering::SeqCst);
                        push_log(
                            &worker_logs,
                            BackupLog::new(
                                format!("[W{worker_id}] {} ({e})", task.file_name),
                                "error",
                            ),
                        )
                        .await;
                    }
                }
            }
        });

        worker_tasks.push(task);
    }

    for (index, task) in tasks.into_iter().enumerate() {
        if stop_flag.load(Ordering::SeqCst) {
            break;
        }
        let sender_index = index % worker_senders.len();
        if worker_senders[sender_index].send(task).await.is_err() {
            break;
        }
    }

    drop(worker_senders);

    for task in worker_tasks {
        let _ = task.await;
    }

    telemetry_done.store(true, Ordering::SeqCst);
    let _ = telemetry_task.await;

    let total = total_found.load(Ordering::SeqCst);
    let final_errors = errors.load(Ordering::SeqCst);
    let final_copied = copied.load(Ordering::SeqCst);
    let final_skipped = skipped.load(Ordering::SeqCst);

    if stop_flag.load(Ordering::SeqCst) {
        emit_state(
            &app,
            session_id,
            "stopped",
            Some("Backup stopped by user.".to_string()),
            None,
        );
        update_runtime_on_finish(&runtime, session_id, None);
        return;
    }

    let summary = format!(
        "Finished: copied {}, skipped {}, errors {}, total {}",
        final_copied, final_skipped, final_errors, total
    );

    push_log(&log_buffer, BackupLog::new(summary.clone(), "info")).await;

    let state_name = if final_errors > 0 {
        "failed"
    } else {
        "finished"
    };

    let last_error = if final_errors > 0 {
        Some(format!("Completed with {final_errors} errors"))
    } else {
        None
    };

    emit_state(
        &app,
        session_id,
        state_name,
        Some(summary),
        last_error.clone(),
    );
    update_runtime_on_finish(&runtime, session_id, last_error);
}

#[tauri::command]
async fn start_backup(
    app: AppHandle,
    request: StartBackupRequest,
    state: State<'_, AppState>,
) -> Result<(), String> {
    let source_path = PathBuf::from(&request.source);
    let dest_path = PathBuf::from(&request.dest);

    if !source_path.exists() || !source_path.is_dir() {
        return Err("Source path does not exist or is not a directory".to_string());
    }

    if !dest_path.exists() {
        std::fs::create_dir_all(&dest_path).map_err(|e| format!("Invalid destination: {e}"))?;
    }

    let max_workers = normalize_workers(request.max_workers);
    let telemetry_interval_ms = normalize_telemetry_interval(request.telemetry_interval_ms);

    let session_id = {
        let mut runtime = state
            .runtime
            .lock()
            .map_err(|_| "Failed to lock runtime state".to_string())?;

        if runtime.is_running {
            return Err("A backup session is already running".to_string());
        }

        runtime.is_running = true;
        runtime.last_error = None;
        runtime.max_workers = max_workers;
        runtime.telemetry_interval_ms = telemetry_interval_ms;
        runtime.session_id = runtime.session_id.saturating_add(1);
        runtime.session_id
    };

    state.stop_flag.store(false, Ordering::SeqCst);
    state.pause_flag.store(false, Ordering::SeqCst);

    emit_state(
        &app,
        session_id,
        "started",
        Some(format!(
            "Session {} started with {} workers",
            session_id, max_workers
        )),
        None,
    );

    async_runtime::spawn(run_backup_session(
        app,
        state.runtime.clone(),
        state.stop_flag.clone(),
        state.pause_flag.clone(),
        request,
        session_id,
        max_workers,
        telemetry_interval_ms,
    ));

    Ok(())
}

#[tauri::command]
async fn stop_backup(app: AppHandle, state: State<'_, AppState>) -> Result<(), String> {
    state.stop_flag.store(true, Ordering::SeqCst);
    let session_id = state
        .runtime
        .lock()
        .map(|s| s.session_id)
        .unwrap_or_default();

    emit_state(
        &app,
        session_id,
        "stopping",
        Some("Stopping backup...".to_string()),
        None,
    );
    Ok(())
}

#[tauri::command]
async fn pause_backup(app: AppHandle, state: State<'_, AppState>) -> Result<(), String> {
    state.pause_flag.store(true, Ordering::SeqCst);
    let session_id = state
        .runtime
        .lock()
        .map(|s| s.session_id)
        .unwrap_or_default();
    emit_state(
        &app,
        session_id,
        "paused",
        Some("Backup paused".to_string()),
        None,
    );
    Ok(())
}

#[tauri::command]
async fn resume_backup(app: AppHandle, state: State<'_, AppState>) -> Result<(), String> {
    state.pause_flag.store(false, Ordering::SeqCst);
    let session_id = state
        .runtime
        .lock()
        .map(|s| s.session_id)
        .unwrap_or_default();
    emit_state(
        &app,
        session_id,
        "resumed",
        Some("Backup resumed".to_string()),
        None,
    );
    Ok(())
}

#[tauri::command]
async fn get_runtime_profile(state: State<'_, AppState>) -> Result<RuntimeProfile, String> {
    let runtime = state
        .runtime
        .lock()
        .map_err(|_| "Failed to lock runtime state".to_string())?;

    Ok(RuntimeProfile {
        max_workers: runtime.max_workers,
        copy_buffer_mb: COPY_BUFFER_SIZE as f64 / 1024.0 / 1024.0,
        telemetry_interval_ms: runtime.telemetry_interval_ms,
    })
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
            pause_backup,
            resume_backup,
            stop_backup,
            get_runtime_profile
        ])
        .setup(|app| {
            let detector = SDCardDetector::new(app.handle().clone());
            detector.start();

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
                        "quit" => app.exit(0),
                        _ => {}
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

                let state = app.state::<AppState>();
                let mut tray_slot = state.tray_icon.lock().unwrap();
                *tray_slot = Some(tray);
            }

            Ok(())
        })
        .run(tauri::generate_context!())
        .expect("error while running tauri application");
}
