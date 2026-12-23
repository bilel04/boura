"use client";

import { useSlotCalendar } from "@/queries/slots";
import type { DeliveryType } from "@/types";

interface SlotPickerProps {
  readonly date: string;
  readonly type: DeliveryType;
  readonly value: string;
  readonly overbook: boolean;
  readonly onChange: (slotId: string) => void;
  readonly onOverbook: (overbook: boolean) => void;
}

const input = "min-h-11 w-full rounded-lg border border-herbier-field bg-background px-3 py-2 text-foreground";

/** Créneaux d'une date, avec leurs places. L'admin peut dépasser, après l'avoir coché. */
export function SlotPicker({ date, type, value, overbook, onChange, onOverbook }: SlotPickerProps) {
  const calendar = useSlotCalendar(date);
  const slots = (calendar.data?.[0]?.slots ?? []).filter((slot) =>
    type === "LIVRAISON" ? slot.allowsDelivery : slot.allowsPickup,
  );
  const selected = slots.find((slot) => slot.slotId === value);
  const full = Boolean(selected && selected.taken >= selected.capacity);

  return (
    <div className="grid gap-1.5 text-sm font-medium">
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
      {full && (
        <label className="flex min-h-11 items-center gap-2">
          <input type="checkbox" checked={overbook} onChange={(event) => onOverbook(event.target.checked)} />
          Dépasser la capacité de ce créneau
        </label>
      )}
    </div>
  );
}
