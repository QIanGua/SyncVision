import { AlertTriangle, CheckCircle2, Info, Sparkles } from "lucide-react";

export interface DelightToastItem {
  id: number;
  title: string;
  detail: string;
  tone: "info" | "success" | "warn" | "error";
}

interface DelightToastStackProps {
  toasts: DelightToastItem[];
  onDismiss: (id: number) => void;
}

export function DelightToastStack({ toasts, onDismiss }: DelightToastStackProps) {
  return (
    <div className="toast-stack" aria-live="polite" aria-atomic="false">
      {toasts.map((toast) => {
        const ToneIcon = (() => {
          if (toast.tone === "success") {
            return CheckCircle2;
          }
          if (toast.tone === "warn" || toast.tone === "error") {
            return AlertTriangle;
          }
          if (toast.tone === "info") {
            return Sparkles;
          }
          return Info;
        })();

        return (
          <article key={toast.id} className={`toast-card tone-${toast.tone}`}>
            <div className="toast-icon">
              <ToneIcon size={16} />
            </div>
            <div className="toast-content">
              <p className="toast-title">{toast.title}</p>
              <p className="toast-detail">{toast.detail}</p>
            </div>
            <button className="toast-close" onClick={() => onDismiss(toast.id)} aria-label="dismiss">
              ×
            </button>
          </article>
        );
      })}
    </div>
  );
}
