import type { Shop } from "@/types";

export const SHOP_LABELS: Record<Shop, string> = { MIDOUN: "Midoun", HOUMT_SOUK: "Houmt Souk" };
export const SHOPS = Object.keys(SHOP_LABELS) as Shop[];

/** Couleur de chaque magasin dans la liste des commandes. */
export const SHOP_ROW_CLASSES: Record<Shop, string> = {
  MIDOUN: "border-l-4 border-l-teal-600 bg-teal-50 hover:bg-teal-100",
  HOUMT_SOUK: "border-l-4 border-l-amber-500 bg-amber-50 hover:bg-amber-100",
};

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
