"use client";

import { useState } from "react";
import { BORDER } from "./fields";
import { useOpenSlots } from "@/hooks/use-slots";
import { cn } from "@/lib/utils";
import type { Draft } from "@/lib/checkout/draft";

const shopDay = new Intl.DateTimeFormat("en-CA", { timeZone: "Africa/Tunis" });
// Midi UTC : la date ne glisse pas d'un jour selon le fuseau du visiteur
const noon = (date: string) => new Date(`${date}T12:00:00Z`);
const format = (date: string, options: Intl.DateTimeFormatOptions) =>
  new Intl.DateTimeFormat("fr-FR", { timeZone: "UTC", ...options }).format(noon(date));

export const longDate = (date: string) => format(date, { weekday: "long", day: "numeric", month: "long" });

/** Le mois affiché : seuls les jours qui ont une place pour ce panier se choisissent. */
export function OpenDaysCalendar({ draft, quantity, bouquetIds, onPick, error }: {
  readonly draft: Draft;
  readonly quantity: number;
  readonly bouquetIds: string[];
  readonly onPick: (date: string) => void;
  readonly error?: string;
}) {
  const today = shopDay.format(new Date());
  const [month, setMonth] = useState((draft.date || today).slice(0, 7));
  const [year, monthNumber] = month.split("-").map(Number);
  const length = new Date(Date.UTC(year, monthNumber, 0)).getUTCDate();
  const days = Array.from({ length }, (_, index) => `${month}-${String(index + 1).padStart(2, "0")}`);
  const slots = useOpenSlots(draft, days[0], days[length - 1], quantity, bouquetIds);
  const open = new Set(slots.data?.filter((slot) => slot.available).map((slot) => slot.date));
  const offset = (noon(days[0]).getUTCDay() + 6) % 7;
  const move = (by: number) => setMonth(new Date(Date.UTC(year, monthNumber - 1 + by, 1)).toISOString().slice(0, 7));
  const arrow = cn("size-11 rounded-lg border-[1.5px] bg-surface disabled:opacity-40", BORDER);

  return (
    <fieldset aria-describedby={error ? "date-error" : undefined}>
      <legend className="mb-2 font-semibold">Quel jour ?</legend>
      <div className="mb-2 flex items-center justify-between">
        <button type="button" className={arrow} aria-label="Mois précédent" disabled={month <= today.slice(0, 7)} onClick={() => move(-1)}>‹</button>
        <p aria-live="polite" className="font-medium capitalize">{format(days[0], { month: "long", year: "numeric" })}</p>
        <button type="button" className={arrow} aria-label="Mois suivant" onClick={() => move(1)}>›</button>
      </div>
      <div className="grid grid-cols-7 gap-1 text-center text-sm">
        {["L", "M", "M", "J", "V", "S", "D"].map((day, index) => <span key={index} aria-hidden className="text-subtle">{day}</span>)}
        {Array.from({ length: offset }, (_, index) => <span key={`blank-${index}`} />)}
        {days.map((date) => (
          <button
            key={date}
            type="button"
            data-date={date}
            aria-label={longDate(date)}
            aria-pressed={draft.date === date}
            data-invalid={Boolean(error) && open.has(date) ? true : undefined}
            disabled={!open.has(date)}
            onClick={() => onPick(date)}
            className={cn("h-11 rounded-lg", draft.date === date ? "bg-brand font-semibold text-white" : open.has(date) ? "bg-surface font-medium" : "text-gray-400 line-through")}
          >
            {Number(date.slice(8))}
          </button>
        ))}
      </div>
      {slots.isFetching && <p role="status" className="mt-2 text-sm">Chargement des jours ouverts…</p>}
      {slots.isError && <p role="alert" className="mt-2 text-sm text-red-700">Les jours ouverts sont indisponibles. Réessayez dans un instant.</p>}
      {slots.isSuccess && open.size === 0 && <p role="status" className="mt-2 text-sm">Aucun jour disponible ce mois-ci.</p>}
      {error && <p id="date-error" className="mt-1 text-sm text-red-700">{error}</p>}
    </fieldset>
  );
}

export function SlotPicker({ draft, quantity, bouquetIds, onPick, error }: {
  readonly draft: Draft;
  readonly quantity: number;
  readonly bouquetIds: string[];
  readonly onPick: (slotId: string) => void;
  readonly error?: string;
}) {
  const slots = useOpenSlots(draft, draft.date, draft.date, quantity, bouquetIds);
  if (!draft.date) return null;

  return (
    <fieldset>
      <legend className="mb-2 font-semibold">Quel créneau, {longDate(draft.date)} ?</legend>
      <div className="grid gap-2">
        {slots.data?.map((slot) => (
          <label
            key={slot.slotId}
            className={cn("flex min-h-12 items-center gap-3 rounded-lg border-[1.5px] bg-surface px-4", draft.slotId === slot.slotId ? "border-brand" : BORDER, !slot.available && "opacity-60")}
          >
            <input
              type="radio"
              name="slotId"
              value={slot.slotId}
              className="size-4 accent-brand"
              disabled={!slot.available}
              data-invalid={error && slot.available ? true : undefined}
              checked={draft.slotId === slot.slotId && slot.available}
              onChange={() => onPick(slot.slotId)}
            />
            <span className="font-medium">{slot.startTime} – {slot.endTime}</span>
            <span className="ml-auto text-sm text-muted-foreground">
              {!slot.available ? "Complet" : slot.remaining ? `Plus que ${slot.remaining} place${slot.remaining > 1 ? "s" : ""}` : "Disponible"}
            </span>
          </label>
        ))}
      </div>
      <p className="mt-1 text-sm text-subtle">Heure de Tunis</p>
      {slots.isSuccess && !slots.data.some((slot) => slot.available) && <p role="status" className="text-sm">Plus de créneau ce jour-là. Choisissez un autre jour.</p>}
      {error && <p className="mt-1 text-sm text-red-700">{error}</p>}
    </fieldset>
  );
}
