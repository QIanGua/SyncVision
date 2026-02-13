import { create } from "zustand";
import type {
  BackupLogEntry,
  BackupStateEvent,
  BackupStateName,
  BackupTelemetryEvent,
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
  currentFileName: string;
  statusLabel: string;
  backupState: BackupStateName;
  sessionId: number;
  lastError: string | null;
  scanMs: number;
  copyMs: number;
  emitCount: number;
  runtimeProfile: RuntimeProfile;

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
  currentFileName: "",
  statusLabel: "idle",
  backupState: "idle",
  sessionId: 0,
  lastError: null,
  scanMs: 0,
  copyMs: 0,
  emitCount: 0,
  runtimeProfile: initialProfile,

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
      const nextLogs = [...state.logs];
      if (event.message) {
        nextLogs.push({
          message: event.message,
          level: event.state === "failed" ? "error" : "info",
          timestampMs: Date.now(),
        });
      }

      return {
        backupState: event.state,
        sessionId: event.sessionId,
        lastError: event.lastError ?? null,
        logs: nextLogs.slice(-MAX_LOGS),
      };
    });
  },

  applyTelemetry: (event) => {
    set((state) => ({
      sessionId: event.sessionId,
      stats: event.stats,
      progressPercent: event.progress.percent,
      progressCurrent: event.progress.current,
      progressTotal: event.progress.total,
      progressSpeed: event.progress.speed,
      currentFileName: event.progress.fileName,
      statusLabel: event.progress.status,
      scanMs: event.scanMs,
      copyMs: event.copyMs,
      emitCount: event.emitCount,
      logs: [...state.logs, ...event.logs].slice(-MAX_LOGS),
    }));
  },

  appendLog: (log) => {
    set((state) => ({ logs: [...state.logs, log].slice(-MAX_LOGS) }));
  },

  appendSystemLog: (message, level = "info") => {
    set((state) => ({
      logs: [...state.logs, { message, level, timestampMs: Date.now() }].slice(-MAX_LOGS),
    }));
  },

  setRuntimeProfile: (runtimeProfile) => {
    set({ runtimeProfile });
  },

  resetForRun: () => {
    set({
      logs: [],
      stats: EMPTY_STATS,
      progressPercent: 0,
      progressCurrent: 0,
      progressTotal: 0,
      progressSpeed: 0,
      currentFileName: "",
      statusLabel: "scanning",
      backupState: "idle",
      lastError: null,
      scanMs: 0,
      copyMs: 0,
      emitCount: 0,
    });
  },
}));
