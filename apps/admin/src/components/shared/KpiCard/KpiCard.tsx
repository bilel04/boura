import { TrendingDown, TrendingUp, type LucideIcon } from "lucide-react";

interface KpiCardProps {
  readonly title: string;
  readonly value: string | number;
  readonly delta?: number; // percentage change vs yesterday
  readonly icon: LucideIcon;
  readonly variant?: "default" | "warning" | "error";
  readonly onClick?: () => void;
}

const baseClass =
  "bg-surface-container-lowest border border-outline-variant rounded-xl p-4 sm:p-5 text-left w-full";

export function KpiCard(card: KpiCardProps) {
  const iconBg = {
    default: "bg-primary-container text-on-primary-container",
    warning: "bg-tertiary-fixed text-tertiary",
    error: "bg-error-container text-on-error-container",
  }[card.variant ?? "default"];

  const deltaPositive = card.delta !== undefined && card.delta >= 0;

  const inner = (
    <>
      <div className="flex items-start justify-between mb-4">
        <div className={`w-10 h-10 rounded-lg flex items-center justify-center ${iconBg}`}>
          <card.icon className="w-5 h-5 flex-shrink-0" />
        </div>

        {card.delta !== undefined && (
          <span
            className={`inline-flex items-center gap-0.5 text-xs font-medium px-2 py-1 rounded-full ${
              deltaPositive
                ? "bg-primary-fixed text-primary"
                : "bg-error-container text-on-error-container"
            }`}
          >
            {deltaPositive ? <TrendingUp className="w-3.5 h-3.5" /> : <TrendingDown className="w-3.5 h-3.5" />}
            {deltaPositive ? "+" : ""}
            {card.delta}%
          </span>
        )}
      </div>

      <p className="text-xl sm:text-2xl font-bold text-on-surface font-headline">{card.value}</p>
      <p className="text-sm text-on-surface-variant mt-1">{card.title}</p>
    </>
  );

  if (card.onClick) {
    return (
      <button
        type="button"
        className={`${baseClass} cursor-pointer hover:bg-surface-container-low transition-colors`}
        onClick={card.onClick}
      >
        {inner}
      </button>
    );
  }

  return <div className={baseClass}>{inner}</div>;
}
