export enum BackupStatus {
  IDLE = 'IDLE',
  SCANNING = 'SCANNING',
  READY_TO_COPY = 'READY_TO_COPY',
  COPYING = 'COPYING',
  COMPLETED = 'COMPLETED',
  ERROR = 'ERROR'
}

export interface LogEntry {
  id: string;
  timestamp: string;
  message: string;
  type: 'info' | 'success' | 'warning' | 'error';
}

export interface BackupStats {
  totalFiles: number;
  copied: number;
  skipped: number;
  errors: number;
  processed: number;
}

export interface FileConfig {
  extensions: string[];
  sourceDirs: string[];
}

export interface DirectoryConfig {
  sourcePath: string;
  destPath: string;
}