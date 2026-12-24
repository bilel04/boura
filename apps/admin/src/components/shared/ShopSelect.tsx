import type { Shop } from "@/types";

export const SHOP_LABELS: Record<Shop, string> = { MIDOUN: "Midoun", HOUMT_SOUK: "Houmt Souk" };
const SHOPS = Object.keys(SHOP_LABELS) as Shop[];

/** Le même choix « Midoun / Houmt Souk » partout : créneaux, zones, réservation, caisse. */
export function ShopSelect({ label = "Boutique", value, onChange, disabled }: {
  readonly label?: string;
  readonly value: Shop;
  readonly onChange: (shop: Shop) => void;
  readonly disabled?: boolean;
}) {
  return (
    <label className="grid gap-1.5 text-sm font-medium">
      {label}
      <select
        className="min-h-11 w-full rounded-lg border border-herbier-field bg-background px-3 py-2 text-foreground"
        value={value}
        disabled={disabled}
        onChange={(event) => onChange(event.target.value as Shop)}
      >
        {SHOPS.map((shop) => (
          <option key={shop} value={shop}>{SHOP_LABELS[shop]}</option>
        ))}
      </select>
    </label>
  );
}
