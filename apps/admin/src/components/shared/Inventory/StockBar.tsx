import type { InventoryItem } from "@/types/inventory";

export function StockBar({ item }: { item: InventoryItem }) {
  const label =
    item.stockQuantity === 0
      ? "Rupture"
      : item.stockQuantity <= item.stockAlertThreshold
        ? "Stock faible"
        : "En stock";
  return (
    <p className="whitespace-nowrap text-sm font-medium tabular-nums">
      <span
        className={
          item.stockQuantity <= item.stockAlertThreshold
            ? "text-destructive"
            : "text-primary"
        }
      >
        {label}
      </span>
      {" · "}
      {item.stockQuantity}
      {item.maxStock != null && ` / ${item.maxStock}`}
    </p>
  );
}
