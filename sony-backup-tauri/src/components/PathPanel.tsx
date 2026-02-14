import { FolderOpen, HardDrive, Pause, Play, Square, Star } from "lucide-react";
import type { PathHistoryEntry } from "../store/appStore";
import type { DeviceInfo } from "../types/device";

interface PathPanelProps {
  source: string;
  dest: string;
  sourceHistory: PathHistoryEntry[];
  destHistory: PathHistoryEntry[];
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
    manual: string;
    unset: string;
    selectSource: string;
    selectDest: string;
    pathHistory: string;
    favoritePath: string;
    unfavoritePath: string;
  };
  onSourceChange: (value: string) => void;
  onDestChange: (value: string) => void;
  onSourceCommit: (value: string) => void;
  onDestCommit: (value: string) => void;
  onPickSourceHistory: (value: string) => void;
  onPickDestHistory: (value: string) => void;
  onToggleSourceFavorite: (value: string) => void;
  onToggleDestFavorite: (value: string) => void;
  onSelectSource: () => void;
  onSelectDest: () => void;
  onStart: () => void;
  onPauseResume: () => void;
  onStop: () => void;
}

export function PathPanel({
  source,
  dest,
  sourceHistory,
  destHistory,
  devices,
  isRunning,
  isPaused,
  labels,
  onSourceChange,
  onDestChange,
  onSourceCommit,
  onDestCommit,
  onPickSourceHistory,
  onPickDestHistory,
  onToggleSourceFavorite,
  onToggleDestFavorite,
  onSelectSource,
  onSelectDest,
  onStart,
  onPauseResume,
  onStop,
}: PathPanelProps) {
  const canStart = Boolean(source && dest) && !isRunning;
  const hasMultiDevices = devices.length > 1;
  const sourceReady = devices.some((device) => device.path === source);
  const sourceFavorite = sourceHistory.some((item) => item.path === source && item.favorite);
  const destFavorite = destHistory.some((item) => item.path === dest && item.favorite);
  const sourceSuggestions = sourceHistory.slice(0, 5);
  const destSuggestions = destHistory.slice(0, 5);

  return (
    <section className="panel path-panel">
      <div className="path-block">
        <div className="path-label-row">
          <label>{labels.source}</label>
          <span className={`status-dot ${sourceReady ? "ok" : "idle"}`}>
            {sourceReady ? labels.ready : labels.manual}
          </span>
        </div>

        {hasMultiDevices ? (
          <div className="path-input-row">
            <select
              className="path-select"
              value={source}
              onChange={(event) => {
                onSourceChange(event.target.value);
                onSourceCommit(event.target.value);
              }}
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
            <button
              className={`favorite-button ${sourceFavorite ? "is-active" : ""}`}
              onClick={() => onToggleSourceFavorite(source)}
              disabled={!source || isRunning}
              title={sourceFavorite ? labels.unfavoritePath : labels.favoritePath}
            >
              <Star size={15} />
            </button>
          </div>
        ) : (
          <div className="path-input-row">
            <input
              className="path-input"
              value={source}
              onChange={(event) => onSourceChange(event.target.value)}
              onBlur={(event) => onSourceCommit(event.target.value)}
              placeholder={labels.sourcePlaceholder}
              disabled={isRunning}
            />
            <button
              className={`favorite-button ${sourceFavorite ? "is-active" : ""}`}
              onClick={() => onToggleSourceFavorite(source)}
              disabled={!source || isRunning}
              title={sourceFavorite ? labels.unfavoritePath : labels.favoritePath}
            >
              <Star size={15} />
            </button>
          </div>
        )}

        {sourceSuggestions.length > 0 ? (
          <div className="history-row">
            <span>{labels.pathHistory}</span>
            <div className="history-chips">
              {sourceSuggestions.map((item) => (
                <button
                  key={item.path}
                  className={`history-chip ${item.favorite ? "is-favorite" : ""}`}
                  onClick={() => onPickSourceHistory(item.path)}
                  disabled={isRunning}
                  title={item.path}
                >
                  {item.path}
                </button>
              ))}
            </div>
          </div>
        ) : null}

        <button className="icon-button" onClick={onSelectSource} disabled={isRunning}>
          <FolderOpen size={16} />
          {labels.selectSource}
        </button>
      </div>

      <div className="path-block">
        <div className="path-label-row">
          <label>{labels.dest}</label>
          <span className={`status-dot ${dest ? "ok" : "idle"}`}>
            {dest ? labels.mounted : labels.unset}
          </span>
        </div>

        <div className="path-input-row">
          <input
            className="path-input"
            value={dest}
            onChange={(event) => onDestChange(event.target.value)}
            onBlur={(event) => onDestCommit(event.target.value)}
            placeholder={labels.destPlaceholder}
            disabled={isRunning}
          />
          <button
            className={`favorite-button ${destFavorite ? "is-active" : ""}`}
            onClick={() => onToggleDestFavorite(dest)}
            disabled={!dest || isRunning}
            title={destFavorite ? labels.unfavoritePath : labels.favoritePath}
          >
            <Star size={15} />
          </button>
        </div>

        {destSuggestions.length > 0 ? (
          <div className="history-row">
            <span>{labels.pathHistory}</span>
            <div className="history-chips">
              {destSuggestions.map((item) => (
                <button
                  key={item.path}
                  className={`history-chip ${item.favorite ? "is-favorite" : ""}`}
                  onClick={() => onPickDestHistory(item.path)}
                  disabled={isRunning}
                  title={item.path}
                >
                  {item.path}
                </button>
              ))}
            </div>
          </div>
        ) : null}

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
