"use client";

import { ShopSelect } from "@/components/shared/ShopSelect";
import { useSlotCalendar } from "@/queries/slots";
import type { DeliveryType, Shop } from "@/types";
import { formatHours } from "@/lib/format";
import { useEffect, useId } from "react";
import { placesLabel, slotCard } from "./ReservationSlots";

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

/** Créneaux d'une date, en cartes avec leurs places. L'admin peut dépasser, après l'avoir coché. */
export function SlotPicker({ shop, onShop, date, type, value, overbook, onChange, onOverbook }: SlotPickerProps) {
  const name = useId();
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
      <fieldset className="min-w-0">
        <legend className="mb-1.5">Créneau</legend>
        {calendar.isFetching && !calendar.data && <p role="status">Chargement…</p>}
        <div className="grid gap-2 sm:grid-cols-2">
          {[
            ...slots.map((slot) => ({ id: slot.slotId, title: formatHours(slot.startTime, slot.endTime), hint: placesLabel(slot) })),
            { id: "", title: "Sans créneau", hint: "Heure libre" },
          ].map((choice) => (
            <label key={choice.id}>
              <input
                type="radio"
                name={name}
                className="peer sr-only"
                checked={(selected ? value : "") === choice.id}
                onChange={() => {
                  onChange(choice.id);
                  onOverbook(false);
                }}
              />
              <span className={slotCard}>
                <span className="font-semibold">{choice.title}</span>
                <span className="text-xs font-normal text-muted-foreground">{choice.hint}</span>
              </span>
            </label>
          ))}
        </div>
      </fieldset>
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
