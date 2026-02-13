import { FolderOpen, HardDrive, Pause, Play, Square } from "lucide-react";
import type { DeviceInfo } from "../types/device";

interface PathPanelProps {
  source: string;
  dest: string;
  devices: DeviceInfo[];
  isRunning: boolean;
  isPaused: boolean;
  labels: {
    source: string;
    dest: string;
    sourcePlaceholder: string;
    destPlaceholder: string;
    start: string;
    pause: string;
    resume: string;
    stop: string;
    ready: string;
    mounted: string;
    selectSource: string;
    selectDest: string;
  };
  onSourceChange: (value: string) => void;
  onDestChange: (value: string) => void;
  onSelectSource: () => void;
  onSelectDest: () => void;
  onStart: () => void;
  onPauseResume: () => void;
  onStop: () => void;
}

export function PathPanel({
  source,
  dest,
  devices,
  isRunning,
  isPaused,
  labels,
  onSourceChange,
  onDestChange,
  onSelectSource,
  onSelectDest,
  onStart,
  onPauseResume,
  onStop,
}: PathPanelProps) {
  const canStart = Boolean(source && dest) && !isRunning;
  const hasMultiDevices = devices.length > 1;
  const sourceReady = devices.some((device) => device.path === source);

  return (
    <section className="panel path-panel">
      <div className="path-block">
        <div className="path-label-row">
          <label>{labels.source}</label>
          <span className={`status-dot ${sourceReady ? "ok" : "idle"}`}>
            {sourceReady ? labels.ready : "MANUAL"}
          </span>
        </div>

        {hasMultiDevices ? (
          <select
            className="path-select"
            value={source}
            onChange={(event) => onSourceChange(event.target.value)}
            disabled={isRunning}
          >
            {devices.map((device) => (
              <option key={device.path} value={device.path}>
                {device.label} ({device.path})
              </option>
            ))}
            {!devices.some((device) => device.path === source) && source ? (
              <option value={source}>{source}</option>
            ) : null}
          </select>
        ) : (
          <input
            className="path-input"
            value={source}
            onChange={(event) => onSourceChange(event.target.value)}
            placeholder={labels.sourcePlaceholder}
            disabled={isRunning}
          />
        )}

        <button className="icon-button" onClick={onSelectSource} disabled={isRunning}>
          <FolderOpen size={16} />
          {labels.selectSource}
        </button>
      </div>

      <div className="path-block">
        <div className="path-label-row">
          <label>{labels.dest}</label>
          <span className={`status-dot ${dest ? "ok" : "idle"}`}>
            {dest ? labels.mounted : "--"}
          </span>
        </div>

        <input
          className="path-input"
          value={dest}
          onChange={(event) => onDestChange(event.target.value)}
          placeholder={labels.destPlaceholder}
          disabled={isRunning}
        />

        <button className="icon-button" onClick={onSelectDest} disabled={isRunning}>
          <HardDrive size={16} />
          {labels.selectDest}
        </button>
      </div>

      <div className="actions-row">
        {!isRunning ? (
          <button className="primary-button" onClick={onStart} disabled={!canStart}>
            <Play size={16} />
            {labels.start}
          </button>
        ) : (
          <>
            <button className="secondary-button" onClick={onPauseResume}>
              {isPaused ? <Play size={16} /> : <Pause size={16} />}
              {isPaused ? labels.resume : labels.pause}
            </button>
            <button className="danger-button" onClick={onStop}>
              <Square size={16} />
              {labels.stop}
            </button>
          </>
        )}
      </div>
    </section>
  );
}
