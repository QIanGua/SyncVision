import { Cpu, Database, Waves } from "lucide-react";
import type { BackupStateName, RuntimeProfile } from "../types/backup";

interface FooterBarProps {
  runtimeProfile: RuntimeProfile;
  state: BackupStateName;
  sessionId: number;
  scanMs: number;
  copyMs: number;
  emitCount: number;
  processed: number;
  droppedLogs: number;
  stopped: boolean;
  labels: {
    system: string;
    idle: string;
    busy: string;
    threads: string;
    buf: string;
    runtime: string;
    session: string;
    telemetry: string;
    processed: string;
    dropped: string;
    live: string;
    stopped: string;
  };
}

const RUNNING_STATES: BackupStateName[] = ["started", "resumed", "paused", "stopping"];

export function FooterBar({
  runtimeProfile,
  state,
  sessionId,
  scanMs,
  copyMs,
  emitCount,
  processed,
  droppedLogs,
  stopped,
  labels,
}: FooterBarProps) {
  const running = RUNNING_STATES.includes(state);

  return (
    <footer className="panel footer-bar">
      <div className="footer-pill">
        <Waves size={14} />
        <span>
          {labels.system}: {running ? labels.busy : labels.idle}
        </span>
      </div>

      <div className="footer-pill">
        <Cpu size={14} />
        <span>
          {labels.threads}: {runtimeProfile.maxWorkers}
        </span>
      </div>

      <div className="footer-pill">
        <Database size={14} />
        <span>
          {labels.buf}: {runtimeProfile.copyBufferMb.toFixed(1)}MB
        </span>
      </div>

      <div className="footer-inline">
        <span>
          {labels.runtime}: {runtimeProfile.telemetryIntervalMs}ms
        </span>
        <span>
          {labels.session}: #{sessionId}
        </span>
        <span>
          {labels.telemetry}: {emitCount} ({scanMs}ms / {copyMs}ms)
        </span>
        <span>
          {labels.processed}: {processed}
        </span>
        <span>
          {labels.dropped}: {droppedLogs}
        </span>
        <span>{stopped ? labels.stopped : labels.live}</span>
      </div>
    </footer>
  );
}
