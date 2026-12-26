"use client";

import { Button } from "@/components/ui/button";
import { formatHours } from "@/lib/format";
import { useSlotCalendar } from "@/queries/slots";
import type { CalendarSlot, DeliveryType, Shop } from "@/types";
import { useEffect } from "react";

export const placesLabel = (slot: CalendarSlot) => {
  const left = slot.capacity - slot.taken;
  return left > 0
    ? `${left} place${left > 1 ? "s" : ""} sur ${slot.capacity}`
    : `Complet · ${slot.taken} pris sur ${slot.capacity}`;
};

/**
 * Ce que l'étape « Date et livraison » sait du créneau. Une réservation sans
 * article compte pour une place : « complet » est donc exact.
 */
export function useReservationSlot({ date, shop, type, value, onStale }: {
  readonly date: string;
  readonly shop: Shop;
  readonly type: DeliveryType;
  readonly value: string;
  readonly onStale: () => void;
}) {
  const calendar = useSlotCalendar(date, shop);
  const day = calendar.data?.[0];
  const slots = (day?.slots ?? []).filter((slot) => (type === "LIVRAISON" ? slot.allowsDelivery : slot.allowsPickup));
  const selected = slots.find((slot) => slot.slotId === value);
  const stale = calendar.isSuccess && Boolean(value) && !selected;

  // Un choix fait pour une autre date ou un autre mode ne doit pas partir avec la commande
  useEffect(() => {
    if (stale) onStale();
  }, [stale, onStale]);

  return {
    calendar,
    slots,
    selected,
    // Tant que ce jour n'est pas lu, rien ne dit qu'il est ouvert ni que le choix y existe
    unread: Boolean(date) && !calendar.data,
    closed: Boolean(day?.closed),
    full: Boolean(selected && selected.taken >= selected.capacity),
  };
}

export const slotCard =
  "flex min-h-14 cursor-pointer flex-col justify-center rounded-xl border px-3 py-2 peer-checked:border-primary peer-checked:bg-[var(--secondary-container)] peer-focus-visible:outline-2 peer-focus-visible:outline-offset-2 peer-focus-visible:outline-ring";

/** Créneaux en cartes. Le dépassement n'est proposé que si le créneau choisi est complet. */
export function ReservationSlots({ state, value, dropped, overbook, onChange, onOverbook }: {
  readonly state: ReturnType<typeof useReservationSlot>;
  readonly value: string;
  /** Le créneau choisi a été retiré : il faut le dire. */
  readonly dropped: boolean;
  readonly overbook: boolean;
  readonly onChange: (slotId: string) => void;
  readonly onOverbook: (overbook: boolean) => void;
}) {
  const { calendar, slots, selected, closed, full } = state;

  if (closed) {
    return <p role="status" className="font-medium">Journée fermée. Choisissez une autre date.</p>;
  }
  return (
    <div className="grid gap-2">
      {calendar.isFetching && !calendar.data && <p role="status">Chargement des créneaux…</p>}
      {calendar.isError && (
        <p role="alert" className="flex flex-wrap items-center gap-2 text-destructive">
          Créneaux indisponibles.
          <Button type="button" variant="outline" className="min-h-11 rounded-full" onClick={() => void calendar.refetch()}>Réessayer</Button>
        </p>
      )}
      {dropped && !value && (
        <p role="status" className="font-medium text-destructive">
          Le créneau choisi n’est pas proposé pour ce jour ou ce mode. Choisissez-en un.
        </p>
      )}
      <fieldset className="min-w-0">
        <legend className="mb-1.5 font-medium">Créneau</legend>
        <div className="grid gap-2 sm:grid-cols-2">
          {slots.map((slot) => (
            <label key={slot.slotId}>
              <input
                type="radio"
                name="reservation-slot"
                className="peer sr-only"
                checked={selected?.slotId === slot.slotId}
                onChange={() => onChange(slot.slotId)}
              />
              <span className={slotCard}>
                <span className="font-semibold">{formatHours(slot.startTime, slot.endTime)}</span>
                <span className="text-xs text-muted-foreground">{placesLabel(slot)}</span>
              </span>
            </label>
          ))}
          <label>
            <input
              type="radio"
              name="reservation-slot"
              className="peer sr-only"
              checked={!value}
              onChange={() => onChange("")}
            />
            <span className={slotCard}>
              <span className="font-semibold">Sans créneau</span>
              <span className="text-xs text-muted-foreground">Heure libre</span>
            </span>
          </label>
        </div>
      </fieldset>
      {full && (
        <div className="grid gap-1 rounded-xl bg-[var(--secondary-container)] p-3">
          <p role="status" className="font-medium">Ce créneau est complet.</p>
          <label className="flex min-h-11 items-center gap-2">
            <input type="checkbox" checked={overbook} onChange={(event) => onOverbook(event.target.checked)} />
            Dépasser la capacité (gérant)
          </label>
          {!overbook && <p className="text-sm">Cochez pour continuer</p>}
        </div>
      )}
    </div>
  );
}
