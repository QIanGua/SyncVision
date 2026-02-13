import { invoke } from "@tauri-apps/api/core";
import { open } from "@tauri-apps/plugin-dialog";
import { useShallow } from "zustand/react/shallow";
import { LANG, type LangCode } from "./lang";
import { useBackendEvents } from "./hooks/useBackendEvents";
import { useRuntimeProfile } from "./hooks/useRuntimeProfile";
import { FooterBar } from "./components/FooterBar";
import { LogConsole } from "./components/LogConsole";
import { PathPanel } from "./components/PathPanel";
import { StatsPanel } from "./components/StatsPanel";
import { TopBar } from "./components/TopBar";
import { TransferPanel } from "./components/TransferPanel";
import { useAppStore } from "./store/appStore";
import type { BackupStateName, ProgressStatus, StartBackupRequest } from "./types/backup";
import "./App.css";

const RUNNING_STATES: BackupStateName[] = ["started", "resumed", "paused", "stopping"];
type I18n = (typeof LANG)["en"];

function App() {
  useBackendEvents();
  useRuntimeProfile();

  const { lang, setLang } = useAppStore(
    useShallow((state) => ({
      lang: state.lang,
      setLang: state.setLang,
    })),
  );

  const t = LANG[lang];

  return (
    <div className="app-shell">
      <ConnectedTopBar t={t} lang={lang} setLang={setLang} />

      <main className="workspace">
        <aside className="left-column">
          <ConnectedPathPanel t={t} />
          <ConnectedStatsPanel t={t} />
        </aside>

        <section className="right-column">
          <ConnectedTransferPanel t={t} />
          <ConnectedLogConsole t={t} />
        </section>
      </main>

      <ConnectedFooterBar t={t} />
    </div>
  );
}

function ConnectedTopBar({ t, lang, setLang }: { t: I18n; lang: LangCode; setLang: (lang: LangCode) => void }) {
  const backupState = useAppStore((state) => state.backupState);
  const running = RUNNING_STATES.includes(backupState);

  const toggleLanguage = () => {
    setLang(lang === "en" ? "cn" : "en");
  };

  return (
    <TopBar
      title={t.title}
      subtitle={t.subtitle}
      verifyLabel="xxHash64 Verified"
      langSwitch={t.langSwitch}
      onToggleLang={toggleLanguage}
      running={running}
    />
  );
}

function ConnectedPathPanel({ t }: { t: I18n }) {
  const {
    source,
    dest,
    devices,
    backupState,
    setSource,
    setDest,
    appendSystemLog,
    resetForRun,
  } = useAppStore(
    useShallow((state) => ({
      source: state.source,
      dest: state.dest,
      devices: state.devices,
      backupState: state.backupState,
      setSource: state.setSource,
      setDest: state.setDest,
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
    }
  };

  const selectDest = async () => {
    const selected = await open({ directory: true, multiple: false, title: t.selectDest });
    if (selected && typeof selected === "string") {
      setDest(selected);
    }
  };

  const startBackup = async () => {
    if (!source || !dest || isRunning) {
      return;
    }

    resetForRun();
    appendSystemLog(`${t.scanning} ${source}`, "info");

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
      appendSystemLog(String(error), "error");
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
      appendSystemLog(String(error), "error");
    }
  };

  const stopBackup = async () => {
    try {
      await invoke("stop_backup");
    } catch (error) {
      appendSystemLog(String(error), "error");
    }
  };

  return (
    <PathPanel
      source={source}
      dest={dest}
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
        selectSource: t.selectSource,
        selectDest: t.selectDest,
      }}
      onSourceChange={setSource}
      onDestChange={setDest}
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
      }}
    />
  );
}

function ConnectedLogConsole({ t }: { t: I18n }) {
  const logs = useAppStore((state) => state.logs);
  return <LogConsole logs={logs} title={t.log} emptyText={t.waitingTelemetry} />;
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
      }}
    />
  );
}

export default App;
