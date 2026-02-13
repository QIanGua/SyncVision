import { Activity, GaugeCircle, LoaderCircle } from "lucide-react";
import { useMemo, type CSSProperties } from "react";

interface TransferPanelProps {
  running: boolean;
  paused: boolean;
  progressPercent: number;
  speed: number;
  current: number;
  total: number;
  currentFileName: string;
  statusLabel: string;
  labels: {
    standby: string;
    noMedia: string;
    speed: string;
    transferDepth: string;
    assets: string;
  };
}

const SEGMENT_COUNT = 56;

export function TransferPanel({
  running,
  paused,
  progressPercent,
  speed,
  current,
  total,
  currentFileName,
  statusLabel,
  labels,
}: TransferPanelProps) {
  const segments = useMemo(
    () =>
      Array.from({ length: SEGMENT_COUNT }, (_, index) => {
        const threshold = ((index + 1) / SEGMENT_COUNT) * 100;
        return progressPercent >= threshold;
      }),
    [progressPercent],
  );

  const ringStyle = {
    ["--progress" as const]: `${progressPercent}%`,
  } as CSSProperties;

  return (
    <section className="panel transfer-panel">
      <div className="transfer-head">
        <div>
          <p className="transfer-state">{running ? (paused ? "PAUSED" : statusLabel) : labels.standby}</p>
          <h2 className="transfer-file">
            {currentFileName || labels.noMedia}
          </h2>
        </div>
        <div className="speed-pill">
          <GaugeCircle size={16} />
          <span>{speed.toFixed(1)}</span>
          <small>{labels.speed}</small>
        </div>
      </div>

      <div className="transfer-core">
        <div className="progress-ring" style={ringStyle}>
          <div className="ring-value">{Math.round(progressPercent)}%</div>
        </div>

        <div className="transfer-metrics">
          <div className="metric-row">
            <Activity size={16} />
            <span>
              {current} / {total} {labels.assets}
            </span>
          </div>
          <div className="metric-row">
            <LoaderCircle size={16} className={running ? "spin" : ""} />
            <span>{labels.transferDepth}</span>
          </div>
        </div>
      </div>

      <div className="segment-track" aria-label="segmented-progress">
        {segments.map((active, index) => (
          <span key={index} className={active ? "segment active" : "segment"} />
        ))}
      </div>
    </section>
  );
}
