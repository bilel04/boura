import { AlertTriangle } from "lucide-react";

interface LowStockAlertProps {
  readonly count: number;
  readonly onViewCritical?: () => void;
}

export function LowStockAlert({ count, onViewCritical }: LowStockAlertProps) {
  if (count === 0) return null;

  return (
    <div
      className="w-fit min-w-[260px] rounded-xl border border-red-100 bg-red-50 p-5"
      style={{ animation: "scale-in 0.3s ease both" }}
    >
      <div className="flex items-start gap-3">
        <AlertTriangle
          className="mt-0.5 h-5 w-5 text-red-500 flex-shrink-0"
          style={{ animation: "pulse-soft 2s ease-in-out infinite" }}
        />
        <div>
          <p
            className="text-xs font-semibold uppercase tracking-widest text-red-500"
            style={{
              animation: "fade-in 0.4s ease both",
              animationDelay: "0.1s",
            }}
          >
            Alerte stock faible
          </p>
          <p className="mt-1 text-4xl font-bold text-gray-900">
            {String(count).padStart(2, "0")} Articles
          </p>
          {onViewCritical && (
            <button
              onClick={onViewCritical}
              className="mt-2 text-sm font-medium text-[var(--primary-container)] underline underline-offset-2 hover:text-[var(--primary)] transition-colors cursor-pointer"
              style={{
                animation: "fade-in 0.4s ease both",
                animationDelay: "0.25s",
              }}
            >
              Voir les articles critiques
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
