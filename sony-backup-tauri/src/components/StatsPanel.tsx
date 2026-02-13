import { AlertCircle, CheckCircle2, Clock3, Search } from "lucide-react";
import type { ReactNode } from "react";
import type { Stats } from "../types/backup";

interface StatsPanelProps {
  stats: Stats;
  labels: {
    found: string;
    copied: string;
    skipped: string;
    errors: string;
  };
}

export function StatsPanel({ stats, labels }: StatsPanelProps) {
  return (
    <section className="panel stats-panel">
      <StatCard
        icon={<Search size={16} />}
        label={labels.found}
        value={stats.found}
        tone="neutral"
      />
      <StatCard
        icon={<CheckCircle2 size={16} />}
        label={labels.copied}
        value={stats.copied}
        tone="success"
      />
      <StatCard
        icon={<Clock3 size={16} />}
        label={labels.skipped}
        value={stats.skipped}
        tone="warn"
      />
      <StatCard
        icon={<AlertCircle size={16} />}
        label={labels.errors}
        value={stats.errors}
        tone="danger"
      />
    </section>
  );
}

interface StatCardProps {
  icon: ReactNode;
  label: string;
  value: number;
  tone: "neutral" | "success" | "warn" | "danger";
}

function StatCard({ icon, label, value, tone }: StatCardProps) {
  return (
    <article className={`stat-card tone-${tone}`}>
      <div className="stat-icon">{icon}</div>
      <p className="stat-label">{label}</p>
      <p className="stat-value">{value.toString().padStart(2, "0")}</p>
    </article>
  );
}
