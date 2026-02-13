pub const SOURCE_SUBDIRS: &[&str] = &["DCIM", "M4ROOT/CLIP"];
pub const SUPPORTED_EXTENSIONS: &[&str] =
    &[".jpg", ".jpeg", ".arw", ".mp4", ".mov", ".heic", ".hif"];

pub const COPY_BUFFER_SIZE: usize = 8 * 1024 * 1024; // 8MB

pub const MIN_WORKERS: usize = 2;
pub const MAX_WORKERS: usize = 32;
pub const WORKER_QUEUE_CAPACITY: usize = 64;

pub const DEFAULT_TELEMETRY_INTERVAL_MS: u64 = 100;
pub const MIN_TELEMETRY_INTERVAL_MS: u64 = 80;
pub const MAX_TELEMETRY_INTERVAL_MS: u64 = 500;

pub fn default_max_workers() -> usize {
    std::thread::available_parallelism()
        .map(|v| v.get())
        .unwrap_or(4)
        .clamp(MIN_WORKERS, MAX_WORKERS)
}

pub fn normalize_workers(requested: Option<usize>) -> usize {
    requested
        .unwrap_or_else(default_max_workers)
        .clamp(MIN_WORKERS, MAX_WORKERS)
}

pub fn normalize_telemetry_interval(requested: Option<u64>) -> u64 {
    requested
        .unwrap_or(DEFAULT_TELEMETRY_INTERVAL_MS)
        .clamp(MIN_TELEMETRY_INTERVAL_MS, MAX_TELEMETRY_INTERVAL_MS)
}
