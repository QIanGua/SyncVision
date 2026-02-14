import { Activity, GaugeCircle, LoaderCircle, Ruler } from "lucide-react";
import { useMemo, type CSSProperties } from "react";

interface TransferPanelProps {
  running: boolean;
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
    segmentedProgressAria: string;
  };
}

const TICK_COUNT = 20;
const SCALE_MARKS = [0, 25, 50, 75, 100];

export function TransferPanel({
  running,
  progressPercent,
  speed,
  current,
  total,
  currentFileName,
  statusLabel,
  labels,
}: TransferPanelProps) {
  const normalizedProgress = Math.max(0, Math.min(100, progressPercent));

  const ticks = useMemo(
    () =>
      Array.from({ length: TICK_COUNT + 1 }, (_, index) => {
        const value = (index / TICK_COUNT) * 100;
        return {
          value,
          active: normalizedProgress >= value,
        };
      }),
    [normalizedProgress],
  );

  const ringStyle = {
    ["--progress" as const]: `${normalizedProgress}%`,
  } as CSSProperties;

  const laneStyle = {
    ["--progress" as const]: `${normalizedProgress}%`,
  } as CSSProperties;

  return (
    <section className={`panel transfer-panel ${running ? "is-running" : ""}`}>
      <div className="transfer-head">
        <div>
          <p className="transfer-state">{running ? statusLabel : labels.standby}</p>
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
          <div className="ring-value">{Math.round(normalizedProgress)}%</div>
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

      <div className="progress-lane" style={laneStyle} aria-label={labels.segmentedProgressAria}>
        <div className="progress-lane-head">
          <span>
            <Ruler size={14} />
            {labels.transferDepth}
          </span>
          <strong>{Math.round(normalizedProgress)}%</strong>
        </div>

        <div className="progress-lane-track">
          <div className="progress-lane-fill" />
          <div className="progress-lane-glow" />
          <span className="progress-lane-handle" />
          <div className="progress-lane-ticks">
            {ticks.map((tick) => (
              <span
                key={tick.value}
                className={`progress-tick ${tick.active ? "active" : ""}`}
                style={{ ["--tick" as const]: `${tick.value}%` } as CSSProperties}
              />
            ))}
          </div>
        </div>

        <div className="progress-lane-scale">
          {SCALE_MARKS.map((mark) => (
            <span key={mark} className={normalizedProgress >= mark ? "active" : ""}>
              {mark}%
            </span>
          ))}
        </div>
      </div>
    </section>
  );
}
