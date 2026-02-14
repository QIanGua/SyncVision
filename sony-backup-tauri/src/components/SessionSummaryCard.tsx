import { CheckCircle2, Gauge, Timer, X } from "lucide-react";

interface SessionSummaryCardProps {
  open: boolean;
  copied: number;
  speed: number;
  durationSeconds: number;
  labels: {
    title: string;
    copied: string;
    speed: string;
    duration: string;
    close: string;
  };
  onClose: () => void;
}

const formatDuration = (durationSeconds: number): string => {
  const total = Math.max(0, Math.round(durationSeconds));
  const minutes = Math.floor(total / 60);
  const seconds = total % 60;
  if (minutes === 0) {
    return `${seconds}s`;
  }
  return `${minutes}m ${seconds}s`;
};

export function SessionSummaryCard({
  open,
  copied,
  speed,
  durationSeconds,
  labels,
  onClose,
}: SessionSummaryCardProps) {
  if (!open) {
    return null;
  }

  return (
    <div className="summary-mask" role="dialog" aria-modal="true" aria-label={labels.title}>
      <section className="summary-card panel">
        <button className="summary-close" onClick={onClose} aria-label={labels.close}>
          <X size={16} />
        </button>

        <header className="summary-head">
          <CheckCircle2 size={20} />
          <h3>{labels.title}</h3>
        </header>

        <div className="summary-grid">
          <article className="summary-item">
            <div className="summary-icon">
              <CheckCircle2 size={15} />
            </div>
            <p className="summary-label">{labels.copied}</p>
            <p className="summary-value">{copied}</p>
          </article>

          <article className="summary-item">
            <div className="summary-icon">
              <Gauge size={15} />
            </div>
            <p className="summary-label">{labels.speed}</p>
            <p className="summary-value">{speed.toFixed(1)} MB/s</p>
          </article>

          <article className="summary-item summary-item-wide">
            <div className="summary-icon">
              <Timer size={15} />
            </div>
            <p className="summary-label">{labels.duration}</p>
            <p className="summary-value">{formatDuration(durationSeconds)}</p>
          </article>
        </div>
      </section>
    </div>
  );
}
