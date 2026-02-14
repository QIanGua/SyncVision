import { create } from "zustand";
import type {
  BackupLogEntry,
  LogMeta,
  BackupStateEvent,
  BackupStateName,
  BackupTelemetryEvent,
  ProgressStatus,
  RuntimeProfile,
  Stats,
} from "../types/backup";
import type { DeviceInfo } from "../types/device";
import type { LangCode, SceneMode, ThemeMode } from "../lang";

const SOURCE_KEY = "syncvision_source";
const DEST_KEY = "syncvision_dest";
const SOURCE_HISTORY_KEY = "syncvision_source_history";
const DEST_HISTORY_KEY = "syncvision_dest_history";
const LANG_KEY = "syncvision_lang";
const THEME_MODE_KEY = "syncvision_theme_mode";
const SCENE_MODE_KEY = "syncvision_scene_mode";
const MAX_PATH_HISTORY = 12;

const EMPTY_STATS: Stats = { found: 0, copied: 0, skipped: 0, errors: 0 };
const MAX_LOGS = 2000;
const EMPTY_LOGS: BackupLogEntry[] = [];

export interface PathHistoryEntry {
  path: string;
  favorite: boolean;
  lastUsedAt: number;
}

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

const normalizePath = (path: string): string => path.trim();

const sortHistory = (entries: PathHistoryEntry[]): PathHistoryEntry[] =>
  entries
    .slice()
    .sort((left, right) => {
      if (left.favorite !== right.favorite) {
        return left.favorite ? -1 : 1;
      }
      return right.lastUsedAt - left.lastUsedAt;
    })
    .slice(0, MAX_PATH_HISTORY);

const loadHistory = (key: string): PathHistoryEntry[] => {
  try {
    const raw = localStorage.getItem(key);
    if (!raw) {
      return [];
    }
    const decoded = JSON.parse(raw) as unknown;
    if (!Array.isArray(decoded)) {
      return [];
    }

    const entries = decoded
      .filter((item): item is PathHistoryEntry => {
        if (!item || typeof item !== "object") {
          return false;
        }
        const candidate = item as Partial<PathHistoryEntry>;
        return (
          typeof candidate.path === "string" &&
          typeof candidate.favorite === "boolean" &&
          typeof candidate.lastUsedAt === "number"
        );
      })
      .map((item) => ({
        path: normalizePath(item.path),
        favorite: item.favorite,
        lastUsedAt: item.lastUsedAt,
      }))
      .filter((item) => item.path.length > 0);

    return sortHistory(entries);
  } catch {
    return [];
  }
};

const saveHistory = (key: string, entries: PathHistoryEntry[]): void => {
  try {
    localStorage.setItem(key, JSON.stringify(entries));
  } catch {
    // Ignore storage failures.
  }
};

const rememberHistoryEntry = (entries: PathHistoryEntry[], rawPath: string): PathHistoryEntry[] => {
  const path = normalizePath(rawPath);
  if (!path) {
    return entries;
  }

  const now = Date.now();
  const existing = entries.find((item) => item.path === path);
  const next = existing
    ? entries.map((item) =>
        item.path === path
          ? {
              ...item,
              lastUsedAt: now,
            }
          : item,
      )
    : [
        ...entries,
        {
          path,
          favorite: false,
          lastUsedAt: now,
        },
      ];

  return sortHistory(next);
};

const toggleFavoriteHistoryEntry = (
  entries: PathHistoryEntry[],
  rawPath: string,
): PathHistoryEntry[] => {
  const path = normalizePath(rawPath);
  if (!path) {
    return entries;
  }

  const now = Date.now();
  const existing = entries.find((item) => item.path === path);
  const next = existing
    ? entries.map((item) =>
        item.path === path
          ? {
              ...item,
              favorite: !item.favorite,
              lastUsedAt: now,
            }
          : item,
      )
    : [
        ...entries,
        {
          path,
          favorite: true,
          lastUsedAt: now,
        },
      ];

  return sortHistory(next);
};

interface AppStore {
  lang: LangCode;
  themeMode: ThemeMode;
  sceneMode: SceneMode;
  source: string;
  dest: string;
  sourceHistory: PathHistoryEntry[];
  destHistory: PathHistoryEntry[];
  devices: DeviceInfo[];
  logs: BackupLogEntry[];
  stats: Stats;
  progressPercent: number;
  progressCurrent: number;
  progressTotal: number;
  progressSpeed: number;
  peakSpeed: number;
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
  setThemeMode: (mode: ThemeMode) => void;
  setSceneMode: (mode: SceneMode) => void;
  setSource: (source: string) => void;
  setDest: (dest: string) => void;
  rememberSourcePath: (path: string) => void;
  rememberDestPath: (path: string) => void;
  toggleSourceFavorite: (path: string) => void;
  toggleDestFavorite: (path: string) => void;
  setDevices: (devices: DeviceInfo[]) => void;
  applyStateEvent: (event: BackupStateEvent) => void;
  applyTelemetry: (event: BackupTelemetryEvent) => void;
  appendLog: (log: BackupLogEntry) => void;
  appendSystemLog: (
    message: string,
    level?: BackupLogEntry["level"],
    code?: string,
    meta?: LogMeta,
  ) => void;
  setRuntimeProfile: (profile: RuntimeProfile) => void;
  resetForRun: () => void;
}

const initialLang = ((): LangCode => {
  const raw = loadString(LANG_KEY, "cn");
  return raw === "en" ? "en" : "cn";
})();

const initialThemeMode = ((): ThemeMode => {
  const raw = loadString(THEME_MODE_KEY, "system");
  if (raw === "light" || raw === "dark") {
    return raw;
  }
  return "system";
})();

const initialSceneMode = ((): SceneMode => {
  const raw = loadString(SCENE_MODE_KEY, "wedding");
  if (raw === "commercial" || raw === "travel") {
    return raw;
  }
  return "wedding";
})();

const initialProfile: RuntimeProfile = {
  maxWorkers: 0,
  copyBufferMb: 8,
  telemetryIntervalMs: 100,
};

export const useAppStore = create<AppStore>((set) => ({
  lang: initialLang,
  themeMode: initialThemeMode,
  sceneMode: initialSceneMode,
  source: loadString(SOURCE_KEY, ""),
  dest: loadString(DEST_KEY, ""),
  sourceHistory: loadHistory(SOURCE_HISTORY_KEY),
  destHistory: loadHistory(DEST_HISTORY_KEY),
  devices: [],
  logs: [],
  stats: EMPTY_STATS,
  progressPercent: 0,
  progressCurrent: 0,
  progressTotal: 0,
  progressSpeed: 0,
  peakSpeed: 0,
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

  setThemeMode: (themeMode) => {
    saveString(THEME_MODE_KEY, themeMode);
    set({ themeMode });
  },

  setSceneMode: (sceneMode) => {
    saveString(SCENE_MODE_KEY, sceneMode);
    set({ sceneMode });
  },

  setSource: (source) => {
    saveString(SOURCE_KEY, source);
    set({ source });
  },

  setDest: (dest) => {
    saveString(DEST_KEY, dest);
    set({ dest });
  },

  rememberSourcePath: (path) => {
    set((state) => {
      const next = rememberHistoryEntry(state.sourceHistory, path);
      saveHistory(SOURCE_HISTORY_KEY, next);
      return { sourceHistory: next };
    });
  },

  rememberDestPath: (path) => {
    set((state) => {
      const next = rememberHistoryEntry(state.destHistory, path);
      saveHistory(DEST_HISTORY_KEY, next);
      return { destHistory: next };
    });
  },

  toggleSourceFavorite: (path) => {
    set((state) => {
      const next = toggleFavoriteHistoryEntry(state.sourceHistory, path);
      saveHistory(SOURCE_HISTORY_KEY, next);
      return { sourceHistory: next };
    });
  },

  toggleDestFavorite: (path) => {
    set((state) => {
      const next = toggleFavoriteHistoryEntry(state.destHistory, path);
      saveHistory(DEST_HISTORY_KEY, next);
      return { destHistory: next };
    });
  },

  setDevices: (devices) => {
    set({ devices });
  },

  applyStateEvent: (event) => {
    set((state) => {
      let nextRing = state.logRing;
      if (event.message || event.messageCode) {
        nextRing = pushLogEntry(nextRing, {
          message: event.message ?? event.messageCode ?? event.state,
          level: event.state === "failed" ? "error" : "info",
          timestampMs: Date.now(),
          code: event.messageCode ?? undefined,
          meta: event.messageMeta ?? undefined,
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
        peakSpeed: Math.max(state.peakSpeed, event.progress.speed),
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

  appendSystemLog: (message, level = "info", code, meta) => {
    set((state) => {
      const nextRing = pushLogEntry(state.logRing, {
        message,
        level,
        timestampMs: Date.now(),
        code,
        meta,
      });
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
      peakSpeed: 0,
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
