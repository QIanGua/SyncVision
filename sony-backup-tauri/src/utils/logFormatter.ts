import { LANG, type LangCode } from "../lang";
import type { BackupLogEntry, LogMeta } from "../types/backup";

const PLACEHOLDER_RE = /\{([a-zA-Z0-9_]+)\}/g;

const readMetaValue = (meta: LogMeta | undefined, key: string): string => {
  if (!meta || !(key in meta)) {
    return "";
  }
  const value = meta[key];
  if (typeof value === "number") {
    return Number.isInteger(value) ? value.toString() : value.toFixed(2);
  }
  return String(value);
};

export const formatLogMessage = (entry: BackupLogEntry, lang: LangCode): string => {
  const templates = LANG[lang].logTemplates;
  if (!entry.code) {
    return entry.message;
  }

  const template = templates[entry.code];
  if (!template) {
    return entry.message;
  }

  return template.replace(PLACEHOLDER_RE, (_, key: string) => {
    const value = readMetaValue(entry.meta, key);
    return value || `{${key}}`;
  });
};
