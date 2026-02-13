import { invoke } from "@tauri-apps/api/core";
import { open } from "@tauri-apps/plugin-dialog";
import { LANG } from "./lang";
import { useBackendEvents } from "./hooks/useBackendEvents";
import { useRuntimeProfile } from "./hooks/useRuntimeProfile";
import { FooterBar } from "./components/FooterBar";
import { LogConsole } from "./components/LogConsole";
import { PathPanel } from "./components/PathPanel";
import { StatsPanel } from "./components/StatsPanel";
import { TopBar } from "./components/TopBar";
import { TransferPanel } from "./components/TransferPanel";
import { useAppStore } from "./store/appStore";
import type { BackupStateName } from "./types/backup";
import "./App.css";

const RUNNING_STATES: BackupStateName[] = ["started", "resumed", "paused", "stopping"];

function App() {
  useBackendEvents();
  useRuntimeProfile();

  const {
    lang,
    source,
    dest,
    devices,
    logs,
    stats,
    progressPercent,
    progressCurrent,
    progressTotal,
    progressSpeed,
    currentFileName,
    statusLabel,
    backupState,
    sessionId,
    runtimeProfile,
    scanMs,
    copyMs,
    emitCount,
    setLang,
    setSource,
    setDest,
    appendSystemLog,
    resetForRun,
  } = useAppStore((state) => ({
      lang: state.lang,
      source: state.source,
      dest: state.dest,
      devices: state.devices,
      logs: state.logs,
      stats: state.stats,
      progressPercent: state.progressPercent,
      progressCurrent: state.progressCurrent,
      progressTotal: state.progressTotal,
      progressSpeed: state.progressSpeed,
      currentFileName: state.currentFileName,
      statusLabel: state.statusLabel,
      backupState: state.backupState,
      sessionId: state.sessionId,
      runtimeProfile: state.runtimeProfile,
      scanMs: state.scanMs,
      copyMs: state.copyMs,
      emitCount: state.emitCount,
      setLang: state.setLang,
      setSource: state.setSource,
      setDest: state.setDest,
      appendSystemLog: state.appendSystemLog,
      resetForRun: state.resetForRun,
    }));

  const t = LANG[lang];
  const isRunning = RUNNING_STATES.includes(backupState);
  const isPaused = backupState === "paused";

  const toggleLanguage = () => {
    setLang(lang === "en" ? "cn" : "en");
  };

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

    try {
      await invoke("start_backup", {
        request: {
          source,
          dest,
          enableChecksum: true,
        },
      });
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
    <div className="app-shell">
      <TopBar
        title={t.title}
        subtitle={t.subtitle}
        verifyLabel="xxHash64 Verified"
        langSwitch={t.langSwitch}
        onToggleLang={toggleLanguage}
        running={isRunning}
      />

      <main className="workspace">
        <aside className="left-column">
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

          <StatsPanel
            stats={stats}
            labels={{
              found: t.found,
              copied: t.copied,
              skipped: t.skipped,
              errors: t.errors,
            }}
          />
        </aside>

        <section className="right-column">
          <TransferPanel
            running={isRunning}
            paused={isPaused}
            progressPercent={progressPercent}
            speed={progressSpeed}
            current={progressCurrent}
            total={progressTotal}
            currentFileName={currentFileName}
            statusLabel={statusLabel}
            labels={{
              standby: t.standby,
              noMedia: t.noMedia,
              speed: t.speed,
              transferDepth: t.transferDepth,
              assets: t.assets,
            }}
          />

          <LogConsole logs={logs} title={t.log} emptyText={t.waitingTelemetry} />
        </section>
      </main>

      <FooterBar
        runtimeProfile={runtimeProfile}
        state={backupState}
        sessionId={sessionId}
        scanMs={scanMs}
        copyMs={copyMs}
        emitCount={emitCount}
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
    </div>
  );
}

export default App;
