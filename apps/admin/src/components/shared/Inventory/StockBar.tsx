"use client";

import { cn } from "@/lib/utils";
import { InventoryItem } from "@/types/inventory";

interface StockBarProps {
  item: InventoryItem;
}

type DerivedStatus = "in_stock" | "low_stock" | "out_of_stock";

function deriveStatus(quantity: number, threshold: number): DerivedStatus {
  if (quantity === 0) return "out_of_stock";
  if (quantity <= threshold) return "low_stock";
  return "in_stock";
}

const STATUS_CONFIG: Record<
  DerivedStatus,
  { barColor: string; textColor: string; label: string }
> = {
  in_stock: {
    barColor: "bg-[#277475]",
    textColor: "text-gray-800",
    label: "",
  },
  low_stock: {
    barColor: "bg-red-500",
    textColor: "text-red-500",
    label: "STOCK FAIBLE",
  },
  out_of_stock: {
    barColor: "bg-red-700",
    textColor: "text-red-700",
    label: "RUPTURE",
  },
};

export function StockBar({ item }: StockBarProps) {
  const { stockQuantity, maxStock = 100, stockAlertThreshold, ...rest } = item;
  const status = deriveStatus(stockQuantity, stockAlertThreshold);
  const cfg = STATUS_CONFIG[status];
  const pct =
    maxStock > 0
      ? Math.min(100, Math.round((stockQuantity / maxStock) * 100))
      : 0;

  return (
    <div className="flex items-center gap-3">
      <div className="w-28 h-2 rounded-full bg-gray-200 overflow-hidden flex-shrink-0">
        <div
          className={cn("h-full rounded-full transition-all", cfg.barColor)}
          style={{ width: `${pct}%` }}
        />
      </div>

      <div className="flex flex-col leading-tight">
        <span className={cn("text-sm font-medium", cfg.textColor)}>
          {stockQuantity} unités
        </span>
        {cfg.label && (
          <span
            className={cn(
              "text-[10px] font-bold uppercase tracking-wide",
              cfg.textColor,
            )}
          >
            {cfg.label}
          </span>
        )}
      </div>
    </div>
  );
}
