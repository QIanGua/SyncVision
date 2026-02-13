import { create } from "zustand";
import type {
  BackupLogEntry,
  BackupStateEvent,
  BackupStateName,
  BackupTelemetryEvent,
  ProgressStatus,
  RuntimeProfile,
  Stats,
} from "../types/backup";
import type { DeviceInfo } from "../types/device";
import type { LangCode } from "../lang";

const SOURCE_KEY = "syncvision_source";
const DEST_KEY = "syncvision_dest";
const LANG_KEY = "syncvision_lang";

const EMPTY_STATS: Stats = { found: 0, copied: 0, skipped: 0, errors: 0 };
const MAX_LOGS = 2000;
const EMPTY_LOGS: BackupLogEntry[] = [];

interface LogRing {
  buffer: BackupLogEntry[];
  start: number;
  size: number;
}

const createLogRing = (): LogRing => ({
  buffer: new Array<BackupLogEntry>(MAX_LOGS),
  start: 0,
  size: 0,
});

const pushLogEntry = (ring: LogRing, entry: BackupLogEntry): LogRing => {
  const next = {
    buffer: ring.buffer.slice(),
    start: ring.start,
    size: ring.size,
  };

  const writeIndex = (next.start + next.size) % MAX_LOGS;
  next.buffer[writeIndex] = entry;

  if (next.size < MAX_LOGS) {
    next.size += 1;
  } else {
    next.start = (next.start + 1) % MAX_LOGS;
  }

  return next;
};

const pushLogEntries = (ring: LogRing, entries: BackupLogEntry[]): LogRing => {
  let next = ring;
  for (const entry of entries) {
    next = pushLogEntry(next, entry);
  }
  return next;
};

const materializeLogs = (ring: LogRing): BackupLogEntry[] => {
  if (ring.size === 0) {
    return EMPTY_LOGS;
  }

  const logs: BackupLogEntry[] = [];
  for (let index = 0; index < ring.size; index += 1) {
    const cursor = (ring.start + index) % MAX_LOGS;
    const item = ring.buffer[cursor];
    if (item) {
      logs.push(item);
    }
  }
  return logs;
};

const loadString = (key: string, fallback: string): string => {
  try {
    return localStorage.getItem(key) ?? fallback;
  } catch {
    return fallback;
  }
};

const saveString = (key: string, value: string): void => {
  try {
    localStorage.setItem(key, value);
  } catch {
    // Ignore storage failures.
  }
};

interface AppStore {
  lang: LangCode;
  source: string;
  dest: string;
  devices: DeviceInfo[];
  logs: BackupLogEntry[];
  stats: Stats;
  progressPercent: number;
  progressCurrent: number;
  progressTotal: number;
  progressSpeed: number;
  progressStatus: ProgressStatus;
  currentFileName: string;
  backupState: BackupStateName;
  sessionId: number;
  lastError: string | null;
  scanMs: number;
  copyMs: number;
  emitCount: number;
  droppedLogs: number;
  processed: number;
  stopped: boolean;
  runtimeProfile: RuntimeProfile;
  logRing: LogRing;

  setLang: (lang: LangCode) => void;
  setSource: (source: string) => void;
  setDest: (dest: string) => void;
  setDevices: (devices: DeviceInfo[]) => void;
  applyStateEvent: (event: BackupStateEvent) => void;
  applyTelemetry: (event: BackupTelemetryEvent) => void;
  appendLog: (log: BackupLogEntry) => void;
  appendSystemLog: (message: string, level?: BackupLogEntry["level"]) => void;
  setRuntimeProfile: (profile: RuntimeProfile) => void;
  resetForRun: () => void;
}

const initialLang = ((): LangCode => {
  const raw = loadString(LANG_KEY, "cn");
  return raw === "en" ? "en" : "cn";
})();

const initialProfile: RuntimeProfile = {
  maxWorkers: 0,
  copyBufferMb: 8,
  telemetryIntervalMs: 100,
};

export const useAppStore = create<AppStore>((set) => ({
  lang: initialLang,
  source: loadString(SOURCE_KEY, ""),
  dest: loadString(DEST_KEY, ""),
  devices: [],
  logs: [],
  stats: EMPTY_STATS,
  progressPercent: 0,
  progressCurrent: 0,
  progressTotal: 0,
  progressSpeed: 0,
  progressStatus: "scanning",
  currentFileName: "",
  backupState: "idle",
  sessionId: 0,
  lastError: null,
  scanMs: 0,
  copyMs: 0,
  emitCount: 0,
  droppedLogs: 0,
  processed: 0,
  stopped: false,
  runtimeProfile: initialProfile,
  logRing: createLogRing(),

  setLang: (lang) => {
    saveString(LANG_KEY, lang);
    set({ lang });
  },

  setSource: (source) => {
    saveString(SOURCE_KEY, source);
    set({ source });
  },

  setDest: (dest) => {
    saveString(DEST_KEY, dest);
    set({ dest });
  },

  setDevices: (devices) => {
    set({ devices });
  },

  applyStateEvent: (event) => {
    set((state) => {
      let nextRing = state.logRing;
      if (event.message) {
        nextRing = pushLogEntry(nextRing, {
          message: event.message,
          level: event.state === "failed" ? "error" : "info",
          timestampMs: Date.now(),
        });
      }

      return {
        backupState: event.state,
        sessionId: event.sessionId,
        lastError: event.lastError ?? null,
        logRing: nextRing,
        logs: materializeLogs(nextRing),
      };
    });
  },

  applyTelemetry: (event) => {
    set((state) => {
      const nextRing = pushLogEntries(state.logRing, event.logs);
      return {
        sessionId: event.sessionId,
        stats: event.stats,
        progressPercent: event.progress.percent,
        progressCurrent: event.progress.current,
        progressTotal: event.progress.total,
        progressSpeed: event.progress.speed,
        progressStatus: event.progress.status,
        currentFileName: event.progress.fileName,
        scanMs: event.scanMs,
        copyMs: event.copyMs,
        emitCount: event.emitCount,
        droppedLogs: event.droppedLogs,
        processed: event.processed,
        stopped: event.stopped,
        logRing: nextRing,
        logs: materializeLogs(nextRing),
      };
    });
  },

  appendLog: (log) => {
    set((state) => {
      const nextRing = pushLogEntry(state.logRing, log);
      return { logRing: nextRing, logs: materializeLogs(nextRing) };
    });
  },

  appendSystemLog: (message, level = "info") => {
    set((state) => {
      const nextRing = pushLogEntry(state.logRing, { message, level, timestampMs: Date.now() });
      return { logRing: nextRing, logs: materializeLogs(nextRing) };
    });
  },

  setRuntimeProfile: (runtimeProfile) => {
    set({ runtimeProfile });
  },

  resetForRun: () => {
    set({
      stats: EMPTY_STATS,
      progressPercent: 0,
      progressCurrent: 0,
      progressTotal: 0,
      progressSpeed: 0,
      progressStatus: "scanning",
      currentFileName: "",
      backupState: "idle",
      lastError: null,
      scanMs: 0,
      copyMs: 0,
      emitCount: 0,
      droppedLogs: 0,
      processed: 0,
      stopped: false,
      logRing: createLogRing(),
      logs: EMPTY_LOGS,
    });
  },
}));
