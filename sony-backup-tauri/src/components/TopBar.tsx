import { BriefcaseBusiness, Camera, Gem, Globe2, Luggage, MonitorCog, MoonStar, ShieldCheck, SunMedium } from "lucide-react";
import type { SceneMode, ThemeMode } from "../lang";

interface TopBarProps {
  title: string;
  subtitle: string;
  verifyLabel: string;
  langSwitch: string;
  themeLabel: string;
  themeMode: ThemeMode;
  themeButtonTitle: string;
  sceneLabel: string;
  sceneMode: SceneMode;
  sceneButtonTitle: string;
  onToggleLang: () => void;
  onToggleTheme: () => void;
  onToggleScene: () => void;
  running: boolean;
}

export function TopBar({
  title,
  subtitle,
  verifyLabel,
  langSwitch,
  themeLabel,
  themeMode,
  themeButtonTitle,
  sceneLabel,
  sceneMode,
  sceneButtonTitle,
  onToggleLang,
  onToggleTheme,
  onToggleScene,
  running,
}: TopBarProps) {
  const ThemeIcon = themeMode === "light" ? SunMedium : themeMode === "dark" ? MoonStar : MonitorCog;
  const SceneIcon = sceneMode === "wedding" ? Gem : sceneMode === "commercial" ? BriefcaseBusiness : Luggage;

  return (
    <header className="topbar panel">
      <div className="brand-wrap">
        <div className={`brand-badge ${running ? "is-running" : ""}`}>
          <Camera size={28} />
        </div>
        <div>
          <h1 className="brand-title">{title}</h1>
          <p className="brand-subtitle">{subtitle}</p>
        </div>
      </div>

      <div className="topbar-right">
        <div className="secure-pill">
          <ShieldCheck size={14} />
          <span>{verifyLabel}</span>
        </div>
        <button className="theme-button" onClick={onToggleTheme} title={themeButtonTitle}>
          <ThemeIcon size={14} />
          {themeLabel}
        </button>
        <button className={`scene-button is-${sceneMode}`} onClick={onToggleScene} title={sceneButtonTitle}>
          <SceneIcon size={14} />
          {sceneLabel}
        </button>
        <button className="lang-button" onClick={onToggleLang}>
          <Globe2 size={14} />
          {langSwitch}
        </button>
      </div>
    </header>
  );
}
