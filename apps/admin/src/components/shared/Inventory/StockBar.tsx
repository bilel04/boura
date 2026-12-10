import type { InventoryItem } from "@/types/inventory";
import { AlertTriangle, CheckCircle2, XCircle } from "lucide-react";

export function StockBar({ item }: { item: InventoryItem }) {
  const { stockQuantity, stockAlertThreshold, maxStock } = item;
  const isEmpty = stockQuantity <= 0;
  const isLow = stockQuantity <= stockAlertThreshold;
  const label = isEmpty ? "Rupture" : isLow ? "Stock faible" : "En stock";
  const tone = isEmpty
    ? "text-destructive"
    : isLow
      ? "text-tertiary"
      : "text-primary";
  const Icon = isEmpty ? XCircle : isLow ? AlertTriangle : CheckCircle2;
  const capacity = maxStock != null && maxStock > 0 ? maxStock : null;
  const quantity =
    capacity == null ? String(stockQuantity) : `${stockQuantity} / ${capacity}`;
  const boundedQuantity =
    capacity == null ? 0 : Math.min(Math.max(stockQuantity, 0), capacity);

  return (
    <div className="min-w-24 space-y-1.5">
      {capacity != null && (
        <div
          role="meter"
          aria-label={`Niveau de stock · ${item.name}`}
          aria-valuemin={0}
          aria-valuemax={capacity}
          aria-valuenow={boundedQuantity}
          aria-valuetext={`${label} · ${quantity}`}
          className="h-1.5 w-full overflow-hidden rounded-full bg-secondary-fixed lg:max-w-44"
        >
          <span
            aria-hidden
            className={`block h-full rounded-full ${isLow ? "bg-tertiary" : "bg-primary"}`}
            style={{ width: `${(boundedQuantity / capacity) * 100}%` }}
          />
        </div>
      )}
      <p className="flex flex-wrap items-center gap-x-1.5 text-sm font-medium tabular-nums">
        <Icon aria-hidden className={`size-4 shrink-0 ${tone}`} />
        <span className={tone}>{label}</span>
        <span className="whitespace-nowrap">
          {" · "}
          {quantity}
        </span>
      </p>
    </div>
  );
}
