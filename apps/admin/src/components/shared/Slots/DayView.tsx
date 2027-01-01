"use client";

import { DayNavigator } from "@/components/shared/DayNavigator";
import { EmptyState, ListSkeleton, ListError } from "@/components/shared/LoadState";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { formatHours, formatShortDay } from "@/lib/format";
import { useCatalogMutation, useSlotCalendar, useSlots } from "@/queries/slots";
import { slotsService } from "@/services/slots";
import type { CalendarSlot, Shop } from "@/types";
import { CalendarDays, TriangleAlert } from "lucide-react";
import { useIsMutating } from "@tanstack/react-query";
import { useEffect, useRef, useState } from "react";
import { toast } from "sonner";
import { Notice } from "@/components/shared/Notice";
import { CloseDayDialog, ClosedDayPanel } from "./CloseDay";
import { failed } from "./failed";
import { Stepper } from "./Stepper";

/** Les envois sans succès, par `date|boutique|créneau` : la capacité demandée. */
export type DayFailures = Record<string, number>;

const dayKey = (date: string, slotId: string) => ["slots", "set-day", date, slotId] as const;
/** Le bouton pressé disparaît : le focus revient au titre de son créneau. */
const focusSlot = (slotId: string) => document.getElementById(`slot-${slotId}`)?.focus({ preventScroll: true });

const longDay = new Intl.DateTimeFormat("fr-FR", { timeZone: "UTC", weekday: "long", day: "numeric", month: "long" });

/** Le dernier appui enregistré, tant qu'il peut être repris. */
interface Saved {
  readonly slot: CalendarSlot;
  readonly context: string;
  readonly capacity: number;
  /** `null` : le jour suivait la semaine type, il doit la suivre à nouveau. */
  readonly previous: number | null;
}

const write = (slot: CalendarSlot, date: string, capacity: number | null) =>
  // La note du jour repart avec la capacité : sans elle, l’API l’effacerait
  slotsService.setDay(slot.slotId, date, { capacity, note: slot.note ?? undefined });

function DaySlot({ slot, date, template, requested, undoing, onSaved, failureKey, onFailure }: {
  readonly slot: CalendarSlot;
  readonly date: string;
  /** La capacité de la semaine type. */
  readonly template?: number;
  readonly requested?: number;
  readonly undoing: boolean;
  readonly onSaved: (saved?: Saved) => void;
  readonly failureKey: string;
  readonly onFailure: (key: string, capacity?: number) => void;
}) {
  // Réponses traitées ici plutôt qu’à l’appel de `mutate` : un refus s’affiche même si le jour a changé
  const save = useCatalogMutation(({ capacity }: { capacity: number; previous: number | null }) => write(slot, date, capacity), {
    networkMode: "always",
    mutationKey: dayKey(date, slot.slotId),
    onSuccess: (_, { capacity, previous }) => {
      onFailure(failureKey);
      onSaved({ slot, context: date, capacity, previous });
    },
    onError: (error, { capacity }) => {
      onFailure(failureKey, capacity);
      failed(error);
    },
  });
  function send(capacity: number) {
    onSaved(undefined);
    save.mutate({ capacity, previous: slot.exception ? slot.capacity : null });
  }
  // Compté hors de la carte : un aller-retour pendant l’envoi ne réactive pas les boutons
  const sending = useIsMutating({ mutationKey: dayKey(date, slot.slotId) }) > 0;
  // Une réponse perdue a pu enregistrer : la relecture tranche
  const arrived = slot.exception && slot.capacity === requested;
  useEffect(() => {
    if (arrived) onFailure(failureKey);
  }, [arrived, failureKey, onFailure]);
  const unsaved = requested !== undefined && !sending && !arrived;
  const hours = formatHours(slot.startTime, slot.endTime);
  const taken = `${slot.taken} pris sur ${slot.capacity}`;
  const over = slot.taken > slot.capacity;
  const full = !over && slot.capacity > 0 && slot.taken === slot.capacity;

  return (
    <li aria-label={hours} className="space-y-3 rounded-2xl border bg-card p-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 id={`slot-${slot.slotId}`} tabIndex={-1} className="font-heading text-xl text-primary outline-none">{hours}</h2>
        {(full || over) && (
          <Badge tone={over ? "red" : "ochre"} icon={TriangleAlert} size="sm">{over ? "Dépassé" : "Complet"}</Badge>
        )}
      </div>
      <p className="text-sm">{taken}</p>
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
          className={`h-full ${over ? "bg-destructive" : full ? "bg-warning" : "bg-primary"}`}
          style={{ width: `${slot.capacity > 0 ? Math.min(100, (slot.taken / slot.capacity) * 100) : slot.taken > 0 ? 100 : 0}%` }}
        />
      </div>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <Stepper
          value={slot.capacity}
          slot={hours}
          busy={sending || undoing}
          onChange={send}
        />
        <Badge tone="mauve" icon={CalendarDays} size="sm">Cette date uniquement</Badge>
      </div>
      {template !== undefined && (
        <p className="text-sm text-muted-foreground">Semaine type : {template}{slot.exception && " · modifié pour ce jour"}</p>
      )}
      {unsaved && (
        <Notice tone="red">
          <span className="block">Non enregistré : {requested} places demandées pour ce jour.</span>
          <span className="mt-2 flex flex-wrap gap-2">
            <Button type="button" variant="neutral" className="rounded-full" onClick={() => { send(requested); focusSlot(slot.slotId); }}>Réessayer</Button>
            <Button type="button" variant="neutral" className="rounded-full" onClick={() => { onFailure(failureKey); focusSlot(slot.slotId); }}>Abandonner</Button>
          </span>
        </Notice>
      )}
    </li>
  );
}

export function DayView({ shop, date, onDate, onWeek, failures, onFailure }: {
  readonly shop: Shop;
  readonly date: string;
  readonly onDate: (date: string) => void;
  readonly onWeek: () => void;
  readonly failures: DayFailures;
  readonly onFailure: (key: string, capacity?: number) => void;
}) {
  const calendar = useSlotCalendar(date, shop);
  const templates = useSlots();
  const [saved, setSaved] = useState<Saved>();
  const undo = useCatalogMutation(({ slot, context, previous }: Saved) => write(slot, context, previous), {
    networkMode: "always",
    onSuccess: () => {
      setSaved(undefined);
      toast.success("Changement annulé");
    },
    onError: failed,
  });
  const [closing, setClosing] = useState(false);
  const closeRef = useRef<HTMLButtonElement>(null);
  const reset = useCatalogMutation(
    (slots: CalendarSlot[]) =>
      Promise.all(slots.map((slot) => slotsService.setDay(slot.slotId, date, { capacity: null, note: slot.note ?? undefined }))),
    {
      networkMode: "always",
      onSuccess: (_, slots) => {
        setSaved(undefined);
        slots.forEach((slot) => onFailure(`${date}|${shop}|${slot.slotId}`));
      },
      onError: failed,
    },
  );
  const day = calendar.data?.[0];
  const exceptions = day?.slots.filter((slot) => slot.exception) ?? [];
  const short = formatShortDay(date);
  // Journée fermée ou créneau retiré : plus de carte pour reprendre l’envoi raté, il s’abandonne ici
  const orphans = day ? Object.keys(failures).filter((key) => key.startsWith(`${date}|${shop}|`)
    && (day.closed || !day.slots.some((slot) => key.endsWith(`|${slot.slotId}`)))) : [];
  const content = useRef<HTMLDivElement>(null);
  // Proposé tant que la valeur à l'écran est bien celle de cet appui
  const done = saved?.context === date
    && day?.slots.find((slot) => slot.slotId === saved.slot.slotId)?.capacity === saved.capacity
    ? saved : undefined;

  return (
    <div ref={content} tabIndex={-1} className={`grid gap-3 outline-none ${done ? "pb-32" : ""}`}>
      <div className="flex flex-wrap items-center gap-2">
        <DayNavigator date={date} onDate={onDate} />
        {day && !day.closed && day.slots.length > 0 && (
          <Button ref={closeRef} type="button" variant="destructiveOutline" className="max-sm:w-full" onClick={() => setClosing(true)}>
            Fermer le {short.replace(/ [^ ]+$/, "")}
          </Button>
        )}
      </div>
      {calendar.isPending && <ListSkeleton label="Chargement des créneaux" />}
      {calendar.isError && <ListError title="Impossible de charger les créneaux" onRetry={() => void calendar.refetch()} />}
      {orphans.length > 0 && (
        <Notice tone="red">
          <span className="block">
            Non enregistré : {orphans.map((key) => `${failures[key]} places`).join(", ")} demandées pour {day?.closed ? "cette journée, maintenant fermée" : "un créneau qui n’est plus proposé ce jour"}.
          </span>
          <Button type="button" variant="neutral" className="mt-2 rounded-full" onClick={() => {
            content.current?.focus({ preventScroll: true });
            orphans.forEach((key) => onFailure(key));
          }}>
            Abandonner la saisie
          </Button>
        </Notice>
      )}
      {day?.closed && <ClosedDayPanel key={`${date}-${shop}`} date={date} shop={shop} />}
      {day && !day.closed && !day.slots.length && (
        <EmptyState title="Aucun créneau ce jour" text="Ajoutez-en dans la semaine type.">
          <Button type="button" className="min-h-11 rounded-full" onClick={onWeek}>Ouvrir la semaine type</Button>
        </EmptyState>
      )}
      {day && !day.closed && day.slots.length > 0 && (
        <>
          <ul aria-label="Créneaux du jour" className="grid gap-3 md:grid-cols-2 xl:grid-cols-3">
            {day.slots.map((slot) => (
              <DaySlot
                key={`${date}-${slot.slotId}`}
                slot={slot}
                date={date}
                template={templates.data?.find((item) => item.id === slot.slotId)?.capacity}
                requested={failures[`${date}|${shop}|${slot.slotId}`]}
                undoing={undo.isPending && undo.variables?.slot.slotId === slot.slotId}
                onSaved={setSaved}
                failureKey={`${date}|${shop}|${slot.slotId}`}
                onFailure={onFailure}
              />
            ))}
          </ul>
          <p className="text-sm text-muted-foreground">Chaque appui est enregistré tout de suite, pour le {longDay.format(new Date(date))} seulement.</p>
          {exceptions.length > 0 && (
            <Button type="button" variant="link" className="justify-self-end" disabled={reset.isPending}
              onClick={() => reset.mutate(exceptions)}>
              Revenir à la semaine type
            </Button>
          )}
        </>
      )}
      {/* Fixé en bas : les boutons des créneaux ne bougent pas sous le doigt */}
      {done && (
        <div className="fixed inset-x-4 bottom-[max(0.75rem,env(safe-area-inset-bottom))] z-10 sm:inset-x-6 wide:left-[17.5rem]">
          <Notice tone="teal" className="shadow-lg">
            <span className="block">{formatHours(done.slot.startTime, done.slot.endTime)} : {done.capacity} places. Enregistré, cette date uniquement.</span>
            <Button type="button" variant="neutral" className="mt-2 rounded-full" disabled={undo.isPending}
              onClick={() => { focusSlot(done.slot.slotId); undo.mutate(done); }}>
              Annuler ce changement
            </Button>
          </Notice>
        </div>
      )}
      {closing && <CloseDayDialog date={date} shop={shop} triggerRef={closeRef} onClose={() => setClosing(false)} />}
    </div>
  );
}
