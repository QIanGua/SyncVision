import { useEffect } from "react";
import { invoke } from "@tauri-apps/api/core";
import type { RuntimeProfile } from "../types/backup";
import { useAppStore } from "../store/appStore";

export const useRuntimeProfile = (): void => {
  useEffect(() => {
    invoke<RuntimeProfile>("get_runtime_profile")
      .then((profile) => {
        useAppStore.getState().setRuntimeProfile(profile);
      })
      .catch((error: unknown) => {
        useAppStore
          .getState()
          .appendSystemLog(
            `Failed to load runtime profile: ${String(error)}`,
            "warn",
            "runtime_profile_load_failed",
            { error: String(error) },
          );
      });
  }, []);
};
