mod config;
mod detector;
mod engine;

use crate::config::{
    normalize_telemetry_interval, normalize_workers, COPY_BUFFER_SIZE, WORKER_QUEUE_CAPACITY,
};
use crate::detector::SDCardDetector;
use crate::engine::{
    build_file_tasks, copy_file_with_retry, get_free_space, get_total_size, resolve_target_path,
    scan_files, should_skip_existing, BackupLog, ConflictPolicy, FileTask, ProgressStatus,
    ProgressUpdate, SkipPolicy, Stats, VerifyMode,
};
use serde::{Deserialize, Serialize};
use serde_json::{json, Value};
use std::collections::VecDeque;
use std::path::PathBuf;
use std::sync::atomic::{AtomicBool, AtomicU32, AtomicU64, Ordering};
use std::sync::Arc;
use std::time::{Duration, Instant};
use tauri::menu::{MenuBuilder, MenuEvent, MenuItemBuilder};
use tauri::tray::{MouseButton, MouseButtonState, TrayIcon, TrayIconBuilder, TrayIconEvent};
use tauri::{async_runtime, AppHandle, Emitter, Manager, State};
use tokio::sync::{mpsc, Mutex as AsyncMutex};

const LOG_BUFFER_CAPACITY: usize = 1_000;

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

#[derive(Debug, Deserialize, Clone)]
#[serde(rename_all = "camelCase")]
struct StartBackupRequest {
    source: String,
    dest: String,
    #[serde(default = "default_enable_checksum")]
    enable_checksum: bool,
    #[serde(default)]
    conflict_policy: ConflictPolicy,
    #[serde(default)]
    skip_policy: SkipPolicy,
    #[serde(default)]
    verify_mode: VerifyMode,
    max_workers: Option<usize>,
    telemetry_interval_ms: Option<u64>,
}

#[derive(Debug, Serialize, Clone)]
#[serde(rename_all = "camelCase")]
struct BackupStateEvent {
    session_id: u64,
    state: String,
    message: Option<String>,
    message_code: Option<String>,
    message_meta: Option<Value>,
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
    dropped_logs: u64,
    processed: u32,
    stopped: bool,
}

#[derive(Debug, Serialize)]
#[serde(rename_all = "camelCase")]
struct RuntimeProfile {
    max_workers: usize,
    copy_buffer_mb: f64,
    telemetry_interval_ms: u64,
}

struct SessionContext {
    app: AppHandle,
    runtime: Arc<std::sync::Mutex<RuntimeState>>,
    stop_flag: Arc<AtomicBool>,
    pause_flag: Arc<AtomicBool>,
    request: StartBackupRequest,
    session_id: u64,
    max_workers: usize,
    telemetry_interval_ms: u64,
}

struct LogBuffer {
    queue: VecDeque<BackupLog>,
    dropped_total: u64,
}

impl LogBuffer {
    fn new() -> Self {
        Self {
            queue: VecDeque::with_capacity(LOG_BUFFER_CAPACITY),
            dropped_total: 0,
        }
    }

    fn push(&mut self, log: BackupLog) {
        if self.queue.len() >= LOG_BUFFER_CAPACITY {
            self.queue.pop_front();
            self.dropped_total = self.dropped_total.saturating_add(1);
        }
        self.queue.push_back(log);
    }

    fn drain(&mut self) -> (Vec<BackupLog>, u64) {
        (self.queue.drain(..).collect::<Vec<_>>(), self.dropped_total)
    }
}

fn default_enable_checksum() -> bool {
    true
}

async fn push_log(log_buffer: &Arc<AsyncMutex<LogBuffer>>, log: BackupLog) {
    let mut logs = log_buffer.lock().await;
    logs.push(log);
}

async fn drain_logs(log_buffer: &Arc<AsyncMutex<LogBuffer>>) -> (Vec<BackupLog>, u64) {
    let mut logs = log_buffer.lock().await;
    logs.drain()
}

fn emit_state(
    app: &AppHandle,
    session_id: u64,
    state: &str,
    message: Option<String>,
    message_code: Option<String>,
    message_meta: Option<Value>,
    last_error: Option<String>,
) {
    let payload = BackupStateEvent {
        session_id,
        state: state.to_string(),
        message,
        message_code,
        message_meta,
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

fn should_finish_telemetry(
    telemetry_done: bool,
    current: u32,
    total: u32,
    logs_empty: bool,
    stop_requested: bool,
    dispatch_done: bool,
    workers_done: bool,
) -> bool {
    if telemetry_done && current >= total && logs_empty {
        return true;
    }

    stop_requested && dispatch_done && workers_done && logs_empty
}

async fn run_backup_session(ctx: SessionContext) {
    let source_path = PathBuf::from(&ctx.request.source);
    let dest_path = PathBuf::from(&ctx.request.dest);

    let total_found = Arc::new(AtomicU32::new(0));
    let copied = Arc::new(AtomicU32::new(0));
    let skipped = Arc::new(AtomicU32::new(0));
    let errors = Arc::new(AtomicU32::new(0));
    let transferred_bytes = Arc::new(AtomicU64::new(0));
    let emit_count = Arc::new(AtomicU64::new(0));
    let telemetry_done = Arc::new(AtomicBool::new(false));
    let dispatch_done = Arc::new(AtomicBool::new(false));
    let workers_done = Arc::new(AtomicBool::new(false));
    let latest_file = Arc::new(AsyncMutex::new(String::new()));
    let log_buffer = Arc::new(AsyncMutex::new(LogBuffer::new()));

    let scan_started_at = Instant::now();
    let source_for_scan = source_path.clone();
    let dest_for_scan = dest_path.clone();
    let tasks = match tokio::task::spawn_blocking(move || {
        let raw_files = scan_files(&source_for_scan);
        build_file_tasks(raw_files, &dest_for_scan)
    })
    .await
    {
        Ok(tasks) => tasks,
        Err(error) => {
            let message = format!("Scan task failed: {error}");
            emit_state(
                &ctx.app,
                ctx.session_id,
                "failed",
                Some(message.clone()),
                Some("scan_task_failed".to_string()),
                Some(json!({ "error": error.to_string() })),
                Some(message.clone()),
            );
            update_runtime_on_finish(&ctx.runtime, ctx.session_id, Some(message));
            return;
        }
    };
    let scan_ms = scan_started_at.elapsed().as_millis() as u64;

    total_found.store(tasks.len() as u32, Ordering::SeqCst);

    push_log(
        &log_buffer,
        BackupLog::with_code(
            format!("Scan complete: {} files", tasks.len()),
            "info",
            "scan_complete",
            json!({ "found": tasks.len() }),
        ),
    )
    .await;

    if tasks.is_empty() {
        let (logs, dropped_logs) = drain_logs(&log_buffer).await;
        let _ = ctx.app.emit(
            "backup-telemetry",
            BackupTelemetryEvent {
                session_id: ctx.session_id,
                progress: ProgressUpdate {
                    file_name: String::new(),
                    percent: 100,
                    current: 0,
                    total: 0,
                    speed: 0.0,
                    status: ProgressStatus::Finished,
                },
                stats: Stats {
                    found: 0,
                    copied: 0,
                    skipped: 0,
                    errors: 0,
                },
                logs,
                scan_ms,
                copy_ms: 0,
                emit_count: 1,
                dropped_logs,
                processed: 0,
                stopped: false,
            },
        );

        emit_state(
            &ctx.app,
            ctx.session_id,
            "finished",
            Some("No transferable media files found.".to_string()),
            Some("no_transferable_media".to_string()),
            Some(json!({})),
            None,
        );
        update_runtime_on_finish(&ctx.runtime, ctx.session_id, None);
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

        push_log(
            &log_buffer,
            BackupLog::with_code(
                message.clone(),
                "error",
                "insufficient_space",
                json!({
                    "requiredGb": required_gb,
                    "freeGb": free_gb
                }),
            ),
        )
        .await;
        let (logs, dropped_logs) = drain_logs(&log_buffer).await;

        let _ = ctx.app.emit(
            "backup-telemetry",
            BackupTelemetryEvent {
                session_id: ctx.session_id,
                progress: ProgressUpdate {
                    file_name: String::new(),
                    percent: 0,
                    current: 0,
                    total: tasks.len() as u32,
                    speed: 0.0,
                    status: ProgressStatus::Failed,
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
                dropped_logs,
                processed: 0,
                stopped: false,
            },
        );

        emit_state(
            &ctx.app,
            ctx.session_id,
            "failed",
            Some(message.clone()),
            Some("insufficient_space".to_string()),
            Some(json!({
                "requiredGb": required_gb,
                "freeGb": free_gb
            })),
            Some(message.clone()),
        );
        update_runtime_on_finish(&ctx.runtime, ctx.session_id, Some(message));
        return;
    }

    let copy_started_at = Instant::now();

    let telemetry_app = ctx.app.clone();
    let telemetry_session_id = ctx.session_id;
    let telemetry_total = tasks.len() as u32;
    let telemetry_copied = copied.clone();
    let telemetry_skipped = skipped.clone();
    let telemetry_errors = errors.clone();
    let telemetry_bytes = transferred_bytes.clone();
    let telemetry_emit_count = emit_count.clone();
    let telemetry_latest_file = latest_file.clone();
    let telemetry_log_buffer = log_buffer.clone();
    let telemetry_done_flag = telemetry_done.clone();
    let telemetry_stop = ctx.stop_flag.clone();
    let telemetry_pause = ctx.pause_flag.clone();
    let telemetry_dispatch_done = dispatch_done.clone();
    let telemetry_workers_done = workers_done.clone();
    let telemetry_interval_ms = ctx.telemetry_interval_ms;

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
            let (logs, dropped_logs) = drain_logs(&telemetry_log_buffer).await;
            let logs_empty = logs.is_empty();
            let count = telemetry_emit_count.fetch_add(1, Ordering::SeqCst) + 1;
            let stop_requested = telemetry_stop.load(Ordering::SeqCst);

            let status = if stop_requested {
                ProgressStatus::Stopping
            } else if telemetry_pause.load(Ordering::SeqCst) {
                ProgressStatus::Paused
            } else if current == 0 {
                ProgressStatus::Scanning
            } else {
                ProgressStatus::Running
            };

            let progress = ProgressUpdate {
                file_name,
                percent: if total > 0 {
                    ((current * 100) / total).min(100)
                } else {
                    100
                },
                current,
                total,
                speed,
                status,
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
                    session_id: telemetry_session_id,
                    progress,
                    stats,
                    logs,
                    scan_ms,
                    copy_ms,
                    emit_count: count,
                    dropped_logs,
                    processed: current,
                    stopped: stop_requested,
                },
            );

            if should_finish_telemetry(
                telemetry_done_flag.load(Ordering::SeqCst),
                current,
                total,
                logs_empty,
                stop_requested,
                telemetry_dispatch_done.load(Ordering::SeqCst),
                telemetry_workers_done.load(Ordering::SeqCst),
            ) {
                break;
            }

            tokio::time::sleep(Duration::from_millis(telemetry_interval_ms)).await;
        }
    });

    let mut worker_senders = Vec::with_capacity(ctx.max_workers);
    let mut worker_tasks = Vec::with_capacity(ctx.max_workers);

    for worker_id in 0..ctx.max_workers {
        let (tx, mut rx) = mpsc::channel::<FileTask>(WORKER_QUEUE_CAPACITY);
        worker_senders.push(tx);

        let worker_stop = ctx.stop_flag.clone();
        let worker_pause = ctx.pause_flag.clone();
        let worker_copied = copied.clone();
        let worker_skipped = skipped.clone();
        let worker_errors = errors.clone();
        let worker_bytes = transferred_bytes.clone();
        let worker_latest_file = latest_file.clone();
        let worker_logs = log_buffer.clone();
        let enable_checksum = ctx.request.enable_checksum;
        let skip_policy = ctx.request.skip_policy;
        let conflict_policy = ctx.request.conflict_policy;
        let verify_mode = ctx.request.verify_mode;

        let task = async_runtime::spawn(async move {
            while let Some(task) = rx.recv().await {
                if worker_stop.load(Ordering::SeqCst) {
                    break;
                }

                {
                    let mut current_file = worker_latest_file.lock().await;
                    *current_file = task.file_name.clone();
                }

                let Some(target_path) = resolve_target_path(&task, conflict_policy) else {
                    worker_skipped.fetch_add(1, Ordering::SeqCst);
                    push_log(
                        &worker_logs,
                        BackupLog::with_code(
                            format!(
                                "[W{worker_id}] Skipped {} (conflict policy)",
                                task.file_name
                            ),
                            "warn",
                            "worker_skipped_conflict",
                            json!({
                                "workerId": worker_id,
                                "fileName": task.file_name
                            }),
                        ),
                    )
                    .await;
                    continue;
                };

                let mut task = task;
                task.target_path = target_path;

                if task.target_path.exists() {
                    match should_skip_existing(
                        &task,
                        &task.target_path,
                        skip_policy,
                        enable_checksum,
                    ) {
                        Ok(true) => {
                            worker_skipped.fetch_add(1, Ordering::SeqCst);
                            push_log(
                                &worker_logs,
                                BackupLog::with_code(
                                    format!("[W{worker_id}] Skipped {}", task.file_name),
                                    "warn",
                                    "worker_skipped_existing",
                                    json!({
                                        "workerId": worker_id,
                                        "fileName": task.file_name
                                    }),
                                ),
                            )
                            .await;
                            continue;
                        }
                        Ok(false) => {}
                        Err(error) => {
                            worker_errors.fetch_add(1, Ordering::SeqCst);
                            push_log(
                                &worker_logs,
                                BackupLog::with_code(
                                    format!(
                                        "[W{worker_id}] {} (skip check failed: {error})",
                                        task.file_name
                                    ),
                                    "error",
                                    "worker_skip_check_failed",
                                    json!({
                                        "workerId": worker_id,
                                        "fileName": task.file_name,
                                        "error": error
                                    }),
                                ),
                            )
                            .await;
                            continue;
                        }
                    }
                }

                match copy_file_with_retry(
                    &task,
                    enable_checksum,
                    verify_mode,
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
                            BackupLog::with_code(
                                format!("[W{worker_id}] {} [{status}]", task.file_name),
                                "success",
                                "worker_copied_verified",
                                json!({
                                    "workerId": worker_id,
                                    "fileName": task.file_name,
                                    "verify": status
                                }),
                            ),
                        )
                        .await;
                    }
                    Err(error) => {
                        if error.contains("Stopped by user") {
                            break;
                        }
                        worker_errors.fetch_add(1, Ordering::SeqCst);
                        push_log(
                            &worker_logs,
                            BackupLog::with_code(
                                format!("[W{worker_id}] {} ({error})", task.file_name),
                                "error",
                                "worker_copy_failed",
                                json!({
                                    "workerId": worker_id,
                                    "fileName": task.file_name,
                                    "error": error
                                }),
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
        if ctx.stop_flag.load(Ordering::SeqCst) {
            break;
        }

        let sender_index = index % worker_senders.len();
        if worker_senders[sender_index].send(task).await.is_err() {
            break;
        }
    }

    dispatch_done.store(true, Ordering::SeqCst);
    drop(worker_senders);

    for task in worker_tasks {
        let _ = task.await;
    }

    let total = total_found.load(Ordering::SeqCst);
    let final_errors = errors.load(Ordering::SeqCst);
    let final_copied = copied.load(Ordering::SeqCst);
    let final_skipped = skipped.load(Ordering::SeqCst);

    if ctx.stop_flag.load(Ordering::SeqCst) {
        push_log(
            &log_buffer,
            BackupLog::with_code(
                format!(
                    "Stopped: copied {}, skipped {}, errors {}, total {}",
                    final_copied, final_skipped, final_errors, total
                ),
                "warn",
                "session_stopped_summary",
                json!({
                    "copied": final_copied,
                    "skipped": final_skipped,
                    "errors": final_errors,
                    "total": total
                }),
            ),
        )
        .await;

        workers_done.store(true, Ordering::SeqCst);
        telemetry_done.store(true, Ordering::SeqCst);
        let _ = telemetry_task.await;

        emit_state(
            &ctx.app,
            ctx.session_id,
            "stopped",
            Some("Backup stopped by user.".to_string()),
            Some("session_stopped_by_user".to_string()),
            Some(json!({})),
            None,
        );
        update_runtime_on_finish(&ctx.runtime, ctx.session_id, None);
        return;
    }

    let summary = format!(
        "Finished: copied {}, skipped {}, errors {}, total {}",
        final_copied, final_skipped, final_errors, total
    );

    push_log(
        &log_buffer,
        BackupLog::with_code(
            summary.clone(),
            "info",
            "session_finished_summary",
            json!({
                "copied": final_copied,
                "skipped": final_skipped,
                "errors": final_errors,
                "total": total
            }),
        ),
    )
    .await;

    workers_done.store(true, Ordering::SeqCst);
    telemetry_done.store(true, Ordering::SeqCst);
    let _ = telemetry_task.await;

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
        &ctx.app,
        ctx.session_id,
        state_name,
        Some(summary),
        if final_errors > 0 {
            Some("session_failed_summary".to_string())
        } else {
            Some("session_finished_summary".to_string())
        },
        Some(json!({
            "copied": final_copied,
            "skipped": final_skipped,
            "errors": final_errors,
            "total": total
        })),
        last_error.clone(),
    );
    update_runtime_on_finish(&ctx.runtime, ctx.session_id, last_error);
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
        Some("session_started".to_string()),
        Some(json!({
            "sessionId": session_id,
            "maxWorkers": max_workers
        })),
        None,
    );

    let context = SessionContext {
        app,
        runtime: state.runtime.clone(),
        stop_flag: state.stop_flag.clone(),
        pause_flag: state.pause_flag.clone(),
        request,
        session_id,
        max_workers,
        telemetry_interval_ms,
    };

    async_runtime::spawn(run_backup_session(context));

    Ok(())
}

#[tauri::command]
async fn stop_backup(app: AppHandle, state: State<'_, AppState>) -> Result<(), String> {
    state.stop_flag.store(true, Ordering::SeqCst);
    state.pause_flag.store(false, Ordering::SeqCst);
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
        Some("session_stopping".to_string()),
        Some(json!({})),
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
        Some("session_paused".to_string()),
        Some(json!({})),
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
        Some("session_resumed".to_string()),
        Some(json!({})),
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
        .plugin(tauri_plugin_dialog::init())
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
                    .on_menu_event(
                        |app: &AppHandle, event: MenuEvent| match event.id().as_ref() {
                            "show" => {
                                if let Some(window) = app.get_webview_window("main") {
                                    let _ = window.show();
                                    let _ = window.set_focus();
                                }
                            }
                            "quit" => app.exit(0),
                            _ => {}
                        },
                    )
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
                if let Ok(mut tray_slot) = state.tray_icon.lock() {
                    *tray_slot = Some(tray);
                };
            }

            Ok(())
        })
        .run(tauri::generate_context!())
        .expect("error while running tauri application");
}

#[cfg(test)]
mod tests {
    use super::should_finish_telemetry;

    #[test]
    fn telemetry_finishes_on_normal_completion() {
        assert!(should_finish_telemetry(
            true, 10, 10, true, false, true, true
        ));
    }

    #[test]
    fn telemetry_finishes_when_stopped_before_full_progress() {
        assert!(should_finish_telemetry(
            false, 2, 10, true, true, true, true
        ));
    }

    #[test]
    fn telemetry_keeps_running_if_workers_not_done() {
        assert!(!should_finish_telemetry(
            false, 2, 10, true, true, true, false
        ));
    }
}
