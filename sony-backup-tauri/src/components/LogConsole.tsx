import { useEffect, useMemo, useRef, useState } from "react";
import { FixedSizeList as List, type ListChildComponentProps } from "react-window";
import type { LangCode } from "../lang";
import type { BackupLogEntry } from "../types/backup";
import { formatLogMessage } from "../utils/logFormatter";

interface LogConsoleProps {
  logs: BackupLogEntry[];
  title: string;
  emptyText: string;
  lineLabel: string;
  jumpFirstErrorLabel: string;
  lang: LangCode;
}

interface RowData {
  logs: BackupLogEntry[];
  lang: LangCode;
  focusedIndex: number | null;
}

const ROW_HEIGHT = 54;
const VISIBLE_HEIGHT = 324;

export function LogConsole({ logs, title, emptyText, lineLabel, jumpFirstErrorLabel, lang }: LogConsoleProps) {
  const listRef = useRef<List<RowData> | null>(null);
  const [focusedIndex, setFocusedIndex] = useState<number | null>(null);
  const [stickToBottom, setStickToBottom] = useState(true);
  const focusTimerRef = useRef<number | null>(null);

  const firstErrorIndex = useMemo(
    () => logs.findIndex((item) => item.level === "error"),
    [logs],
  );

  useEffect(() => {
    if (logs.length > 0 && stickToBottom) {
      listRef.current?.scrollToItem(logs.length - 1, "end");
    }
  }, [logs.length, stickToBottom]);

  useEffect(() => {
    return () => {
      if (focusTimerRef.current !== null) {
        window.clearTimeout(focusTimerRef.current);
      }
    };
  }, []);

  const jumpFirstError = (): void => {
    if (firstErrorIndex < 0) {
      return;
    }

    listRef.current?.scrollToItem(firstErrorIndex, "start");
    setFocusedIndex(firstErrorIndex);
    setStickToBottom(false);

    if (focusTimerRef.current !== null) {
      window.clearTimeout(focusTimerRef.current);
    }
    focusTimerRef.current = window.setTimeout(() => {
      setFocusedIndex(null);
      setStickToBottom(true);
      focusTimerRef.current = null;
    }, 2600);
  };

  return (
    <section className="panel log-panel">
      <div className="log-head">
        <h3>{title}</h3>
        <div className="log-tools">
          <p>
            {logs.length} {lineLabel}
          </p>
          {firstErrorIndex >= 0 ? (
            <button className="log-jump-button" onClick={jumpFirstError}>
              {jumpFirstErrorLabel}
            </button>
          ) : null}
        </div>
      </div>

      {logs.length === 0 ? (
        <div className="log-empty">{emptyText}</div>
      ) : (
        <List<RowData>
          className="log-list"
          ref={listRef}
          height={VISIBLE_HEIGHT}
          itemCount={logs.length}
          itemData={{ logs, lang, focusedIndex }}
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
  const message = formatLogMessage(log, data.lang);
  const date = new Date(log.timestampMs);
  const time = date.toLocaleTimeString([], {
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
    hour12: false,
  });

  return (
    <div
      style={style}
      className={`log-row level-${log.level} ${data.focusedIndex === index ? "is-focused" : ""}`}
    >
      <span className="log-time">{time}</span>
      <span className="log-message">{message}</span>
    </div>
  );
}
