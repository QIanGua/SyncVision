export type LogLevel = "info" | "success" | "warn" | "error";

export type BackupStateName =
  | "idle"
  | "started"
  | "paused"
  | "resumed"
  | "stopping"
  | "stopped"
  | "finished"
  | "failed";

export interface ProgressUpdate {
  fileName: string;
  percent: number;
  current: number;
  total: number;
  speed: number;
  status: string;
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
}

export interface BackupTelemetryEvent {
  sessionId: number;
  progress: ProgressUpdate;
  stats: Stats;
  logs: BackupLogEntry[];
  scanMs: number;
  copyMs: number;
  emitCount: number;
}

export interface BackupStateEvent {
  sessionId: number;
  state: BackupStateName;
  message?: string | null;
  lastError?: string | null;
}

export interface RuntimeProfile {
  maxWorkers: number;
  copyBufferMb: number;
  telemetryIntervalMs: number;
}

export interface StartBackupRequest {
  source: string;
  dest: string;
  enableChecksum: boolean;
  maxWorkers?: number;
  telemetryIntervalMs?: number;
}
