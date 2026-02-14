import { useEffect, useMemo, useState } from "react";
import { useAppStore } from "../store/appStore";

type ResolvedTheme = "light" | "dark";

const querySystemDark = (): boolean => {
  if (typeof window === "undefined" || typeof window.matchMedia !== "function") {
    return false;
  }
  return window.matchMedia("(prefers-color-scheme: dark)").matches;
};

export const useTheme = (): ResolvedTheme => {
  const themeMode = useAppStore((state) => state.themeMode);
  const [systemDark, setSystemDark] = useState<boolean>(() => querySystemDark());

  useEffect(() => {
    if (typeof window === "undefined" || typeof window.matchMedia !== "function") {
      return;
    }
    const media = window.matchMedia("(prefers-color-scheme: dark)");
    const onChange = (event: MediaQueryListEvent): void => {
      setSystemDark(event.matches);
    };
    setSystemDark(media.matches);
    media.addEventListener("change", onChange);
    return () => media.removeEventListener("change", onChange);
  }, []);

  const resolvedTheme = useMemo<ResolvedTheme>(() => {
    if (themeMode === "light" || themeMode === "dark") {
      return themeMode;
    }
    return systemDark ? "dark" : "light";
  }, [themeMode, systemDark]);

  useEffect(() => {
    document.documentElement.setAttribute("data-theme", resolvedTheme);
  }, [resolvedTheme]);

  return resolvedTheme;
};
