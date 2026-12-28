"use client";

import {
  MenuOption,
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import type { Tone } from "@/components/ui/badge";
import { SHOPS } from "@/lib/enums";
import type { Shop } from "@/types";
import { Store } from "lucide-react";
import { useId } from "react";

export const SHOP_LABELS: Record<Shop, string> = { MIDOUN: "Midoun", HOUMT_SOUK: "Houmt Souk" };
export { SHOPS };

/** Teinte de chaque magasin dans les menus, assortie à ses lignes de commandes. */
export const SHOP_TONES: Record<Shop, Tone> = { MIDOUN: "teal", HOUMT_SOUK: "ochre" };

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
  const id = useId();
  return (
    <div className="grid gap-1.5 text-sm font-medium">
      <label htmlFor={id}>{label}</label>
      <Select value={value} onValueChange={(next) => onChange(next as Shop)} disabled={disabled}>
        <SelectTrigger id={id} className="min-h-11 w-full text-foreground">
          <SelectValue />
        </SelectTrigger>
        <SelectContent>
          {SHOPS.map((shop) => (
            <SelectItem key={shop} value={shop}>
              <MenuOption tone={SHOP_TONES[shop]} icon={Store} label={SHOP_LABELS[shop]} />
            </SelectItem>
          ))}
        </SelectContent>
      </Select>
    </div>
  );
}
