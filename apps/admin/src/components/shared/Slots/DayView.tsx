"use client";

import { EmptyState, ListSkeleton, LoadError } from "@/components/shared/LoadState";
import { Button } from "@/components/ui/button";
import { addDaysTo, capitalize, formatHours, formatShortDay } from "@/lib/format";
import { useCatalogMutation, useSlotCalendar } from "@/queries/slots";
import { slotsService } from "@/services/slots";
import type { CalendarSlot, Shop } from "@/types";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { useRef, useState } from "react";
import { toast } from "sonner";
import { CloseDayDialog, ClosedDayPanel } from "./CloseDay";
import { failed } from "./failed";
import { Stepper } from "./Stepper";

function DaySlot({ slot, date }: { readonly slot: CalendarSlot; readonly date: string }) {
  // La note du jour repart avec la capacité : sans elle, l’API l’effacerait
  const save = useCatalogMutation((capacity: number) =>
    slotsService.setDay(slot.slotId, date, { capacity, note: slot.note ?? undefined }),
  );
  const hours = formatHours(slot.startTime, slot.endTime);
  const taken = `${slot.taken} pris sur ${slot.capacity}`;
  const over = slot.taken > slot.capacity;
  const full = !over && slot.capacity > 0 && slot.taken === slot.capacity;

  return (
    <li aria-label={hours} className="space-y-3 rounded-2xl border bg-card p-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 className="font-heading text-xl text-primary">{hours}</h2>
        {(full || over) && (
          <span className={`rounded-full px-3 py-1 text-xs font-semibold ${over ? "bg-destructive/10 text-destructive" : "bg-[var(--secondary-container)] text-primary"}`}>
            {over ? "Dépassé" : "Complet"}
          </span>
        )}
      </div>
      <p className="text-sm">
        {taken}
        {slot.exception && <span className="text-muted-foreground"> · modifié pour ce jour</span>}
      </p>
      <div
        role="meter"
        aria-label="Places prises"
        aria-valuemin={0}
        aria-valuemax={Math.max(1, slot.capacity, slot.taken)}
        aria-valuenow={slot.taken}
        aria-valuetext={taken}
        className="h-2 overflow-hidden rounded-full bg-secondary-fixed"
      >
        <div
          className={`h-full ${over ? "bg-destructive" : "bg-primary"}`}
          style={{ width: `${slot.capacity > 0 ? Math.min(100, (slot.taken / slot.capacity) * 100) : slot.taken > 0 ? 100 : 0}%` }}
        />
      </div>
      <Stepper
        value={slot.capacity}
        slot={hours}
        busy={save.isPending}
        onChange={(capacity) =>
          save.mutate(capacity, { onSuccess: () => toast.success("Capacité du jour enregistrée"), onError: failed })
        }
      />
    </li>
  );
}

function DateNavigator({ date, onDate }: { readonly date: string; readonly onDate: (date: string) => void }) {
  const arrow = "size-11 shrink-0 rounded-full";
  return (
    <div className="flex items-center gap-2">
      <Button type="button" variant="outline" size="icon" className={arrow} aria-label="Jour précédent" onClick={() => onDate(addDaysTo(date, -1))}>
        <ChevronLeft aria-hidden className="size-5" />
      </Button>
      {/* Le champ date couvre le libellé : un appui ouvre le calendrier, pour un jour éloigné */}
      <label className="relative min-h-11 flex-1 content-center rounded-full border bg-card text-center font-semibold focus-within:outline-2 focus-within:outline-ring sm:max-w-56">
        <span aria-hidden>{capitalize(formatShortDay(date))}</span>
        <input
          type="date"
          aria-label="Choisir une date"
          className="absolute inset-0 h-full w-full cursor-pointer opacity-0"
          value={date}
          onClick={(event) => event.currentTarget.showPicker?.()}
          onChange={(event) => event.target.value && onDate(event.target.value)}
        />
      </label>
      <Button type="button" variant="outline" size="icon" className={arrow} aria-label="Jour suivant" onClick={() => onDate(addDaysTo(date, 1))}>
        <ChevronRight aria-hidden className="size-5" />
      </Button>
    </div>
  );
}

export function DayView({ shop, date, onDate, onWeek }: {
  readonly shop: Shop;
  readonly date: string;
  readonly onDate: (date: string) => void;
  readonly onWeek: () => void;
}) {
  const calendar = useSlotCalendar(date, shop);
  const [closing, setClosing] = useState(false);
  const closeRef = useRef<HTMLButtonElement>(null);
  const reset = useCatalogMutation((slots: CalendarSlot[]) =>
    Promise.all(slots.map((slot) => slotsService.setDay(slot.slotId, date, { capacity: null, note: slot.note ?? undefined }))),
  );
  const day = calendar.data?.[0];
  const exceptions = day?.slots.filter((slot) => slot.exception) ?? [];
  const short = formatShortDay(date);

  return (
    <div className="grid gap-3">
      <DateNavigator date={date} onDate={onDate} />
      {calendar.isPending && <ListSkeleton label="Chargement des créneaux" />}
      {calendar.isError && <LoadError title="Impossible de charger les créneaux" onRetry={() => void calendar.refetch()} />}
      {day?.closed && <ClosedDayPanel key={`${date}-${shop}`} date={date} shop={shop} />}
      {day && !day.closed && !day.slots.length && (
        <EmptyState title="Aucun créneau ce jour" text="Ajoutez-en dans la semaine type.">
          <Button type="button" className="min-h-11 rounded-full" onClick={onWeek}>Ouvrir la semaine type</Button>
        </EmptyState>
      )}
      {day && !day.closed && day.slots.length > 0 && (
        <>
          <ul aria-label="Créneaux du jour" className="grid gap-3 md:grid-cols-2 xl:grid-cols-3">
            {day.slots.map((slot) => <DaySlot key={slot.slotId} slot={slot} date={date} />)}
          </ul>
          <div className="flex flex-wrap justify-end gap-2">
            {exceptions.length > 0 && (
              <Button
                type="button"
                variant="link"
                className="min-h-11"
                disabled={reset.isPending}
                onClick={() => reset.mutate(exceptions, { onError: failed })}
              >
                Revenir à la semaine type
              </Button>
            )}
            <Button ref={closeRef} type="button" variant="outline" className="min-h-11 rounded-full" onClick={() => setClosing(true)}>
              Fermer le {short.replace(/ [^ ]+$/, "")}
            </Button>
          </div>
        </>
      )}
      {closing && <CloseDayDialog date={date} shop={shop} triggerRef={closeRef} onClose={() => setClosing(false)} />}
    </div>
  );
}
