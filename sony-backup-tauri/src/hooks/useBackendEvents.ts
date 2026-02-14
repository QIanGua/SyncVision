import { useEffect, useRef } from "react";
import { listen } from "@tauri-apps/api/event";
import type { BackupStateEvent, BackupTelemetryEvent } from "../types/backup";
import type { DeviceInfo } from "../types/device";
import { useAppStore } from "../store/appStore";

const ACTIVE_FLUSH_INTERVAL_MS = 100;
const IDLE_FLUSH_INTERVAL_MS = 200;

const mergeTelemetryBatch = (batch: BackupTelemetryEvent[]): BackupTelemetryEvent => {
  const last = batch[batch.length - 1];
  const mergedLogs = batch.flatMap((item) => item.logs);

  return {
    ...last,
    logs: mergedLogs,
  };
};

export const useBackendEvents = (): void => {
  const queueRef = useRef<BackupTelemetryEvent[]>([]);

  useEffect(() => {
    let active = true;
    let timerId: number | undefined;

    const flushQueue = (): void => {
      if (!active || queueRef.current.length === 0) {
        return;
      }
      const batch = queueRef.current.splice(0, queueRef.current.length);
      useAppStore.getState().applyTelemetry(mergeTelemetryBatch(batch));
    };

    const getInterval = (): number =>
      document.visibilityState === "hidden" ? IDLE_FLUSH_INTERVAL_MS : ACTIVE_FLUSH_INTERVAL_MS;

    const scheduleFlush = (): void => {
      timerId = window.setTimeout(() => {
        flushQueue();
        if (active) {
          scheduleFlush();
        }
      }, getInterval());
    };

    scheduleFlush();

    const onVisibilityChange = (): void => {
      flushQueue();
      if (timerId !== undefined) {
        window.clearTimeout(timerId);
      }
      if (active) {
        scheduleFlush();
      }
    };

    document.addEventListener("visibilitychange", onVisibilityChange);

    let unlistenTelemetry: (() => void) | undefined;
    let unlistenState: (() => void) | undefined;
    let unlistenDevices: (() => void) | undefined;

    const registerListeners = async (): Promise<void> => {
      const telemetryHandler = await listen<BackupTelemetryEvent>("backup-telemetry", (event) => {
        queueRef.current.push(event.payload);
      });

      const stateHandler = await listen<BackupStateEvent>("backup-state", (event) => {
        useAppStore.getState().applyStateEvent(event.payload);
      });

      const devicesHandler = await listen<DeviceInfo[]>("sd-cards-update", (event) => {
        const devices = event.payload;
        const store = useAppStore.getState();
        store.setDevices(devices);

        if (devices.length === 0) {
          return;
        }

        const hasCurrent = devices.some((device) => device.path === store.source);
        if (!store.source || !hasCurrent) {
          store.setSource(devices[0].path);
          store.appendSystemLog(
            `Detected source: ${devices[0].label}`,
            "info",
            "source_detected",
            { label: devices[0].label },
          );
        }
      });

      unlistenTelemetry = telemetryHandler;
      unlistenState = stateHandler;
      unlistenDevices = devicesHandler;
    };

    registerListeners().catch((error: unknown) => {
      useAppStore
        .getState()
        .appendSystemLog(
          `Event listener registration failed: ${String(error)}`,
          "error",
          "listener_registration_failed",
          { error: String(error) },
        );
    });

    return () => {
      active = false;
      document.removeEventListener("visibilitychange", onVisibilityChange);
      if (timerId !== undefined) {
        window.clearTimeout(timerId);
      }
      flushQueue();
      unlistenTelemetry?.();
      unlistenState?.();
      unlistenDevices?.();
    };
  }, []);
};
