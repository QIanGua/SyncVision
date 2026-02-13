import { Camera, Globe2, ShieldCheck } from "lucide-react";

interface TopBarProps {
  title: string;
  subtitle: string;
  verifyLabel: string;
  langSwitch: string;
  onToggleLang: () => void;
  running: boolean;
}

export function TopBar({
  title,
  subtitle,
  verifyLabel,
  langSwitch,
  onToggleLang,
  running,
}: TopBarProps) {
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
        <button className="lang-button" onClick={onToggleLang}>
          <Globe2 size={14} />
          {langSwitch}
        </button>
      </div>
    </header>
  );
}
