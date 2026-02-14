import { useCallback, useEffect, useRef, useState } from "react";
import { invoke } from "@tauri-apps/api/core";
import { open } from "@tauri-apps/plugin-dialog";
import { useShallow } from "zustand/react/shallow";
import { LANG, type LangCode, type SceneMode, type ThemeMode } from "./lang";
import { useBackendEvents } from "./hooks/useBackendEvents";
import { useRuntimeProfile } from "./hooks/useRuntimeProfile";
import { useTheme } from "./hooks/useTheme";
import { DelightToastStack, type DelightToastItem } from "./components/DelightToast";
import { FooterBar } from "./components/FooterBar";
import { LogConsole } from "./components/LogConsole";
import { PathPanel } from "./components/PathPanel";
import { SessionSummaryCard } from "./components/SessionSummaryCard";
import { StatsPanel } from "./components/StatsPanel";
import { TopBar } from "./components/TopBar";
import { TransferPanel } from "./components/TransferPanel";
import { useAppStore } from "./store/appStore";
import type { BackupStateName, ProgressStatus, StartBackupRequest } from "./types/backup";
import "./App.css";

const RUNNING_STATES: BackupStateName[] = ["started", "resumed", "paused", "stopping"];
const MILESTONE_LEVELS = [25, 50, 75, 100];
type I18n = (typeof LANG)["en"];

interface SessionSummaryState {
  copied: number;
  speed: number;
  durationSeconds: number;
}

const interpolate = (template: string, values: Record<string, string | number>): string => {
  let next = template;
  for (const [key, value] of Object.entries(values)) {
    next = next.split(`{${key}}`).join(String(value));
  }
  return next;
};

function App() {
  useBackendEvents();
  useRuntimeProfile();

  const { lang, setLang } = useAppStore(
    useShallow((state) => ({
      lang: state.lang,
      setLang: state.setLang,
    })),
  );

  useTheme();

  const { themeMode, setThemeMode, sceneMode, setSceneMode } = useAppStore(
    useShallow((state) => ({
      themeMode: state.themeMode,
      setThemeMode: state.setThemeMode,
      sceneMode: state.sceneMode,
      setSceneMode: state.setSceneMode,
    })),
  );

  const { backupState, progressPercent, currentFileName, sessionId, stats, copyMs, progressSpeed, peakSpeed } = useAppStore(
    useShallow((state) => ({
      backupState: state.backupState,
      progressPercent: state.progressPercent,
      currentFileName: state.currentFileName,
      sessionId: state.sessionId,
      stats: state.stats,
      copyMs: state.copyMs,
      progressSpeed: state.progressSpeed,
      peakSpeed: state.peakSpeed,
    })),
  );

  const [toasts, setToasts] = useState<DelightToastItem[]>([]);
  const [summary, setSummary] = useState<SessionSummaryState | null>(null);
  const toastSeqRef = useRef(0);
  const toastTimersRef = useRef<number[]>([]);
  const previousStateRef = useRef<BackupStateName>(backupState);
  const previousSessionRef = useRef(sessionId);
  const previousThemeModeRef = useRef<ThemeMode>(themeMode);
  const previousSceneModeRef = useRef<SceneMode>(sceneMode);
  const milestonesRef = useRef<Set<number>>(new Set());

  const t = LANG[lang];
  const themeLabelMap = {
    system: t.themeSystem,
    light: t.themeLight,
    dark: t.themeDark,
  };
  const sceneLabelMap = {
    wedding: t.sceneWedding,
    commercial: t.sceneCommercial,
    travel: t.sceneTravel,
  };

  const dismissToast = useCallback((id: number) => {
    setToasts((current) => current.filter((toast) => toast.id !== id));
  }, []);

  const pushToast = useCallback(
    (title: string, detail: string, tone: DelightToastItem["tone"]) => {
      const id = toastSeqRef.current + 1;
      toastSeqRef.current = id;
      setToasts((current) => [...current, { id, title, detail, tone }].slice(-3));
      const timer = window.setTimeout(() => {
        dismissToast(id);
      }, 2800);
      toastTimersRef.current.push(timer);
    },
    [dismissToast],
  );

  useEffect(() => {
    return () => {
      for (const timer of toastTimersRef.current) {
        window.clearTimeout(timer);
      }
      toastTimersRef.current = [];
    };
  }, []);

  useEffect(() => {
    if (previousSessionRef.current !== sessionId) {
      milestonesRef.current = new Set();
      previousSessionRef.current = sessionId;
    }
  }, [sessionId]);

  useEffect(() => {
    document.documentElement.setAttribute("data-scene", sceneMode);
  }, [sceneMode]);

  useEffect(() => {
    if (previousThemeModeRef.current === themeMode) {
      return;
    }
    previousThemeModeRef.current = themeMode;
    pushToast(
      t.theme,
      interpolate(t.toastThemeChanged, { themeLabel: themeLabelMap[themeMode] }),
      "info",
    );
  }, [themeMode, pushToast, t, themeLabelMap]);

  useEffect(() => {
    if (previousSceneModeRef.current === sceneMode) {
      return;
    }
    previousSceneModeRef.current = sceneMode;
    pushToast(
      t.scene,
      interpolate(t.toastSceneChanged, { sceneLabel: sceneLabelMap[sceneMode] }),
      "info",
    );
  }, [sceneMode, pushToast, t, sceneLabelMap]);

  useEffect(() => {
    if (previousStateRef.current === backupState) {
      return;
    }
    previousStateRef.current = backupState;

    if (backupState === "started") {
      setSummary(null);
      milestonesRef.current = new Set();
      pushToast(t.toastIngestStartedTitle, t.toastIngestStartedDetail, "info");
      return;
    }

    if (backupState === "paused") {
      pushToast(t.toastPausedTitle, t.toastPausedDetail, "warn");
      return;
    }

    if (backupState === "resumed") {
      pushToast(t.toastResumedTitle, t.toastResumedDetail, "info");
      return;
    }

    if (backupState === "stopping") {
      pushToast(t.toastStoppingTitle, t.toastStoppingDetail, "warn");
      return;
    }

    if (backupState === "stopped") {
      setSummary(null);
      milestonesRef.current = new Set();
      pushToast(t.toastStoppedTitle, t.toastStoppedDetail, "warn");
      return;
    }

    if (backupState === "finished") {
      milestonesRef.current = new Set();
      setSummary({
        copied: stats.copied,
        speed: Math.max(progressSpeed, peakSpeed),
        durationSeconds: copyMs > 0 ? copyMs / 1000 : 0,
      });
      pushToast(t.toastFinishedTitle, t.toastFinishedDetail, "success");
      return;
    }

    if (backupState === "failed") {
      setSummary(null);
      milestonesRef.current = new Set();
      pushToast(t.toastFailedTitle, t.toastFailedDetail, "error");
    }
  }, [backupState, pushToast, t, stats.copied, progressSpeed, peakSpeed, copyMs]);

  useEffect(() => {
    if (backupState !== "started" && backupState !== "resumed") {
      return;
    }

    for (const level of MILESTONE_LEVELS) {
      if (progressPercent < level || milestonesRef.current.has(level)) {
        continue;
      }
      milestonesRef.current.add(level);
      pushToast(
        interpolate(t.toastMilestoneTitle, { percent: level }),
        interpolate(t.toastMilestoneDetail, { fileName: currentFileName || t.noMedia }),
        level === 100 ? "success" : "info",
      );
    }
  }, [backupState, progressPercent, currentFileName, pushToast, t]);

  return (
    <div className="app-shell">
      <ConnectedTopBar
        t={t}
        lang={lang}
        setLang={setLang}
        themeMode={themeMode}
        setThemeMode={setThemeMode}
        sceneMode={sceneMode}
        setSceneMode={setSceneMode}
      />

      <main className="workspace">
        <aside className="left-column">
          <ConnectedPathPanel t={t} />
          <ConnectedStatsPanel t={t} />
        </aside>

        <section className="right-column">
          <ConnectedTransferPanel t={t} />
          <ConnectedLogConsole t={t} lang={lang} />
        </section>
      </main>

      <ConnectedFooterBar t={t} />
      <SessionSummaryCard
        open={summary !== null}
        copied={summary?.copied ?? 0}
        speed={summary?.speed ?? 0}
        durationSeconds={summary?.durationSeconds ?? 0}
        labels={{
          title: t.summaryTitle,
          copied: t.summaryCopied,
          speed: t.summarySpeed,
          duration: t.summaryDuration,
          close: t.summaryClose,
        }}
        onClose={() => setSummary(null)}
      />
      <DelightToastStack toasts={toasts} onDismiss={dismissToast} />
    </div>
  );
}

function ConnectedTopBar({
  t,
  lang,
  setLang,
  themeMode,
  setThemeMode,
  sceneMode,
  setSceneMode,
}: {
  t: I18n;
  lang: LangCode;
  setLang: (lang: LangCode) => void;
  themeMode: ThemeMode;
  setThemeMode: (mode: ThemeMode) => void;
  sceneMode: SceneMode;
  setSceneMode: (mode: SceneMode) => void;
}) {
  const backupState = useAppStore((state) => state.backupState);
  const running = RUNNING_STATES.includes(backupState);

  const toggleLanguage = () => {
    setLang(lang === "en" ? "cn" : "en");
  };

  const themeLabelMap = {
    system: t.themeSystem,
    light: t.themeLight,
    dark: t.themeDark,
  };

  const toggleTheme = () => {
    const next = themeMode === "system" ? "light" : themeMode === "light" ? "dark" : "system";
    setThemeMode(next);
  };

  const sceneLabelMap = {
    wedding: t.sceneWedding,
    commercial: t.sceneCommercial,
    travel: t.sceneTravel,
  };

  const toggleScene = () => {
    const next = sceneMode === "wedding" ? "commercial" : sceneMode === "commercial" ? "travel" : "wedding";
    setSceneMode(next);
  };

  return (
    <TopBar
      title={t.title}
      subtitle={t.subtitle}
      verifyLabel={t.verifyLabel}
      langSwitch={t.langSwitch}
      themeLabel={`${t.theme}: ${themeLabelMap[themeMode]}`}
      themeMode={themeMode}
      themeButtonTitle={t.themeSwitchTitle}
      sceneLabel={`${t.scene}: ${sceneLabelMap[sceneMode]}`}
      sceneMode={sceneMode}
      sceneButtonTitle={t.sceneSwitchTitle}
      onToggleLang={toggleLanguage}
      onToggleTheme={toggleTheme}
      onToggleScene={toggleScene}
      running={running}
    />
  );
}

function ConnectedPathPanel({ t }: { t: I18n }) {
  const {
    source,
    dest,
    sourceHistory,
    destHistory,
    devices,
    backupState,
    setSource,
    setDest,
    rememberSourcePath,
    rememberDestPath,
    toggleSourceFavorite,
    toggleDestFavorite,
    appendSystemLog,
    resetForRun,
  } = useAppStore(
    useShallow((state) => ({
      source: state.source,
      dest: state.dest,
      sourceHistory: state.sourceHistory,
      destHistory: state.destHistory,
      devices: state.devices,
      backupState: state.backupState,
      setSource: state.setSource,
      setDest: state.setDest,
      rememberSourcePath: state.rememberSourcePath,
      rememberDestPath: state.rememberDestPath,
      toggleSourceFavorite: state.toggleSourceFavorite,
      toggleDestFavorite: state.toggleDestFavorite,
      appendSystemLog: state.appendSystemLog,
      resetForRun: state.resetForRun,
    })),
  );

  const isRunning = RUNNING_STATES.includes(backupState);
  const isPaused = backupState === "paused";

  const selectSource = async () => {
    const selected = await open({ directory: true, multiple: false, title: t.selectSource });
    if (selected && typeof selected === "string") {
      setSource(selected);
      rememberSourcePath(selected);
    }
  };

  const selectDest = async () => {
    const selected = await open({ directory: true, multiple: false, title: t.selectDest });
    if (selected && typeof selected === "string") {
      setDest(selected);
      rememberDestPath(selected);
    }
  };

  const startBackup = async () => {
    if (!source || !dest || isRunning) {
      return;
    }

    resetForRun();
    rememberSourcePath(source);
    rememberDestPath(dest);
    appendSystemLog(`${t.scanning}: ${source}`, "info", "scan_started", { source });

    const request: StartBackupRequest = {
      source,
      dest,
      enableChecksum: true,
      conflictPolicy: "rename_with_counter",
      skipPolicy: "size_mtime",
      verifyMode: "read_back_hash",
    };

    try {
      await invoke("start_backup", { request });
    } catch (error) {
      appendSystemLog(String(error), "error", "command_failed", {
        action: "start_backup",
        error: String(error),
      });
    }
  };

  const togglePause = async () => {
    try {
      if (isPaused) {
        await invoke("resume_backup");
      } else {
        await invoke("pause_backup");
      }
    } catch (error) {
      appendSystemLog(String(error), "error", "command_failed", {
        action: isPaused ? "resume_backup" : "pause_backup",
        error: String(error),
      });
    }
  };

  const stopBackup = async () => {
    try {
      await invoke("stop_backup");
    } catch (error) {
      appendSystemLog(String(error), "error", "command_failed", {
        action: "stop_backup",
        error: String(error),
      });
    }
  };

  return (
    <PathPanel
      source={source}
      dest={dest}
      sourceHistory={sourceHistory}
      destHistory={destHistory}
      devices={devices}
      isRunning={isRunning}
      isPaused={isPaused}
      labels={{
        source: t.source,
        dest: t.dest,
        sourcePlaceholder: t.sourcePlaceholder,
        destPlaceholder: t.destPlaceholder,
        start: t.start,
        pause: t.pause,
        resume: t.resume,
        stop: t.stop,
        ready: t.ready,
        mounted: t.mounted,
        manual: t.manual,
        unset: t.unset,
        selectSource: t.selectSource,
        selectDest: t.selectDest,
        pathHistory: t.pathHistory,
        favoritePath: t.favoritePath,
        unfavoritePath: t.unfavoritePath,
      }}
      onSourceChange={setSource}
      onDestChange={setDest}
      onSourceCommit={rememberSourcePath}
      onDestCommit={rememberDestPath}
      onPickSourceHistory={(value) => {
        setSource(value);
        rememberSourcePath(value);
      }}
      onPickDestHistory={(value) => {
        setDest(value);
        rememberDestPath(value);
      }}
      onToggleSourceFavorite={toggleSourceFavorite}
      onToggleDestFavorite={toggleDestFavorite}
      onSelectSource={selectSource}
      onSelectDest={selectDest}
      onStart={startBackup}
      onPauseResume={togglePause}
      onStop={stopBackup}
    />
  );
}

function ConnectedStatsPanel({ t }: { t: I18n }) {
  const stats = useAppStore((state) => state.stats);

  return (
    <StatsPanel
      stats={stats}
      labels={{
        found: t.found,
        copied: t.copied,
        skipped: t.skipped,
        errors: t.errors,
      }}
    />
  );
}

function ConnectedTransferPanel({ t }: { t: I18n }) {
  const { backupState, progressPercent, progressCurrent, progressTotal, progressSpeed, progressStatus, currentFileName } =
    useAppStore(
      useShallow((state) => ({
        backupState: state.backupState,
        progressPercent: state.progressPercent,
        progressCurrent: state.progressCurrent,
        progressTotal: state.progressTotal,
        progressSpeed: state.progressSpeed,
        progressStatus: state.progressStatus,
        currentFileName: state.currentFileName,
      })),
    );

  const isRunning = RUNNING_STATES.includes(backupState);

  const statusLabels: Record<ProgressStatus, string> = {
    scanning: t.statusScanning,
    running: t.statusRunning,
    paused: t.statusPaused,
    stopping: t.statusStopping,
    finished: t.statusFinished,
    failed: t.statusFailed,
  };

  return (
    <TransferPanel
      running={isRunning}
      progressPercent={progressPercent}
      speed={progressSpeed}
      current={progressCurrent}
      total={progressTotal}
      currentFileName={currentFileName}
      statusLabel={statusLabels[progressStatus]}
      labels={{
        standby: t.standby,
        noMedia: t.noMedia,
        speed: t.speed,
        transferDepth: t.transferDepth,
        assets: t.assets,
        segmentedProgressAria: t.segmentedProgressAria,
      }}
    />
  );
}

function ConnectedLogConsole({ t, lang }: { t: I18n; lang: LangCode }) {
  const logs = useAppStore((state) => state.logs);
  return (
    <LogConsole
      logs={logs}
      title={t.log}
      emptyText={t.waitingTelemetry}
      lineLabel={t.logLines}
      jumpFirstErrorLabel={t.jumpFirstError}
      lang={lang}
    />
  );
}

function ConnectedFooterBar({ t }: { t: I18n }) {
  const { runtimeProfile, backupState, sessionId, scanMs, copyMs, emitCount, processed, droppedLogs, stopped } = useAppStore(
    useShallow((state) => ({
      runtimeProfile: state.runtimeProfile,
      backupState: state.backupState,
      sessionId: state.sessionId,
      scanMs: state.scanMs,
      copyMs: state.copyMs,
      emitCount: state.emitCount,
      processed: state.processed,
      droppedLogs: state.droppedLogs,
      stopped: state.stopped,
    })),
  );

  return (
    <FooterBar
      runtimeProfile={runtimeProfile}
      state={backupState}
      sessionId={sessionId}
      scanMs={scanMs}
      copyMs={copyMs}
      emitCount={emitCount}
      processed={processed}
      droppedLogs={droppedLogs}
      stopped={stopped}
      labels={{
        system: t.system,
        idle: t.idle,
        busy: t.busy,
        threads: t.threads,
        buf: t.buf,
        runtime: t.runtime,
        session: t.session,
        telemetry: t.telemetry,
        processed: t.processed,
        dropped: t.dropped,
        live: t.live,
        stopped: t.stopped,
      }}
    />
  );
}

export default App;
