export type LogLevel = "info" | "success" | "warn" | "error";
export type LogMetaValue = string | number | boolean;
export type LogMeta = Record<string, LogMetaValue>;

export type BackupStateName =
  | "idle"
  | "started"
  | "paused"
  | "resumed"
  | "stopping"
  | "stopped"
  | "finished"
  | "failed";

export type ProgressStatus =
  | "scanning"
  | "running"
  | "paused"
  | "stopping"
  | "finished"
  | "failed";

export interface ProgressUpdate {
  fileName: string;
  percent: number;
  current: number;
  total: number;
  speed: number;
  status: ProgressStatus;
}

export interface Stats {
  found: number;
  copied: number;
  skipped: number;
  errors: number;
}

export interface BackupLogEntry {
  message: string;
  level: LogLevel;
  timestampMs: number;
  code?: string;
  meta?: LogMeta;
}

export interface BackupTelemetryEvent {
  sessionId: number;
  progress: ProgressUpdate;
  stats: Stats;
  logs: BackupLogEntry[];
  scanMs: number;
  copyMs: number;
  emitCount: number;
  droppedLogs: number;
  processed: number;
  stopped: boolean;
}

export interface BackupStateEvent {
  sessionId: number;
  state: BackupStateName;
  message?: string | null;
  messageCode?: string | null;
  messageMeta?: LogMeta | null;
  lastError?: string | null;
}

export interface RuntimeProfile {
  maxWorkers: number;
  copyBufferMb: number;
  telemetryIntervalMs: number;
}

export type ConflictPolicy = "rename_with_counter" | "overwrite" | "skip";
export type SkipPolicy = "size_mtime" | "size_only" | "checksum";
export type VerifyMode = "read_back_hash" | "stream_only";

export interface StartBackupRequest {
  source: string;
  dest: string;
  enableChecksum: boolean;
  conflictPolicy?: ConflictPolicy;
  skipPolicy?: SkipPolicy;
  verifyMode?: VerifyMode;
  maxWorkers?: number;
  telemetryIntervalMs?: number;
}
