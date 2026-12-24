"use client";

import { ShopSelect } from "@/components/shared/ShopSelect";
import { useSlotCalendar } from "@/queries/slots";
import type { DeliveryType, Shop } from "@/types";
import { useEffect } from "react";

interface SlotPickerProps {
  readonly shop: Shop;
  readonly onShop: (shop: Shop) => void;
  readonly date: string;
  readonly type: DeliveryType;
  readonly value: string;
  readonly overbook: boolean;
  readonly onChange: (slotId: string) => void;
  readonly onOverbook: (overbook: boolean) => void;
}

const input = "min-h-11 w-full rounded-lg border border-herbier-field bg-background px-3 py-2 text-foreground";

/** Créneaux d'une date, avec leurs places. L'admin peut dépasser, après l'avoir coché. */
export function SlotPicker({ shop, onShop, date, type, value, overbook, onChange, onOverbook }: SlotPickerProps) {
  const calendar = useSlotCalendar(date, shop);
  const slots = (calendar.data?.[0]?.slots ?? []).filter((slot) =>
    type === "LIVRAISON" ? slot.allowsDelivery : slot.allowsPickup,
  );
  const selected = slots.find((slot) => slot.slotId === value);
  const stale = calendar.isSuccess && Boolean(value) && !selected;

  // Un choix fait pour une autre date ou un autre mode ne doit pas partir avec la commande
  useEffect(() => {
    if (!stale) return;
    onChange("");
    onOverbook(false);
  }, [stale, onChange, onOverbook]);

  return (
    <div className="grid gap-1.5 text-sm font-medium">
      <ShopSelect label="Boutique qui prépare" value={shop} onChange={onShop} />
      <label className="grid gap-1.5">
        Créneau
        <select
          className={input}
          value={selected ? value : ""}
          onChange={(event) => {
            onChange(event.target.value);
            onOverbook(false);
          }}
        >
          <option value="">{calendar.isFetching ? "Chargement…" : "Sans créneau (heure libre)"}</option>
          {slots.map((slot) => (
            <option key={slot.slotId} value={slot.slotId}>
              {slot.startTime} – {slot.endTime} · {slot.taken}/{slot.capacity}
              {slot.taken >= slot.capacity ? " (complet)" : ""}
            </option>
          ))}
        </select>
      </label>
      {calendar.isError && <p role="alert" className="text-destructive">Créneaux indisponibles.</p>}
      {calendar.data?.[0]?.closed && <p role="status">Journée fermée.</p>}
      {/* Le nombre de bouquets n'est pas toujours connu ici : la case reste proposée */}
      {selected && (
        <label className="flex min-h-11 items-center gap-2">
          <input type="checkbox" checked={overbook} onChange={(event) => onOverbook(event.target.checked)} />
          Dépasser la capacité du créneau s’il n’y a plus assez de places
        </label>
      )}
    </div>
  );
}
