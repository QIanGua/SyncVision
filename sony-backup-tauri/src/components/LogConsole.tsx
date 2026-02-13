import { useEffect, useRef } from "react";
import { FixedSizeList as List, type ListChildComponentProps } from "react-window";
import type { BackupLogEntry } from "../types/backup";

interface LogConsoleProps {
  logs: BackupLogEntry[];
  title: string;
  emptyText: string;
}

interface RowData {
  logs: BackupLogEntry[];
}

const ROW_HEIGHT = 54;
const VISIBLE_HEIGHT = 324;

export function LogConsole({ logs, title, emptyText }: LogConsoleProps) {
  const listRef = useRef<List<RowData> | null>(null);

  useEffect(() => {
    if (logs.length > 0) {
      listRef.current?.scrollToItem(logs.length - 1, "end");
    }
  }, [logs.length]);

  return (
    <section className="panel log-panel">
      <div className="log-head">
        <h3>{title}</h3>
        <p>{logs.length} lines</p>
      </div>

      {logs.length === 0 ? (
        <div className="log-empty">{emptyText}</div>
      ) : (
        <List<RowData>
          className="log-list"
          ref={listRef}
          height={VISIBLE_HEIGHT}
          itemCount={logs.length}
          itemData={{ logs }}
          itemSize={ROW_HEIGHT}
          width="100%"
        >
          {LogRow}
        </List>
      )}
    </section>
  );
}

function LogRow({ index, style, data }: ListChildComponentProps<RowData>) {
  const log = data.logs[index];
  const date = new Date(log.timestampMs);
  const time = date.toLocaleTimeString([], {
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
    hour12: false,
  });

  return (
    <div style={style} className={`log-row level-${log.level}`}>
      <span className="log-time">{time}</span>
      <span className="log-message">{log.message}</span>
    </div>
  );
}
