"use client";

import { EmptyState, ListSkeleton, LoadError } from "@/components/shared/LoadState";
import { Button } from "@/components/ui/button";
import { Switch } from "@/components/ui/switch";
import { SHOP_LABELS } from "@/components/shared/ShopSelect";
import { formatHours } from "@/lib/format";
import { useCatalogMutation, useSlots } from "@/queries/slots";
import { slotsService } from "@/services/slots";
import type { Shop, Slot, UpdateSlotDto } from "@/types";
import { X } from "lucide-react";
import { useState, type FormEvent } from "react";
import { toast } from "sonner";
import { failed } from "./failed";
import { Stepper } from "./Stepper";

const input = "min-h-11 w-full rounded-lg border border-herbier-field bg-background px-3 py-2 text-foreground";
// Lundi d'abord ; 0 reste dimanche pour l'API
const WEEK = [
  [1, "Lun", "lundi"], [2, "Mar", "mardi"], [3, "Mer", "mercredi"], [4, "Jeu", "jeudi"],
  [5, "Ven", "vendredi"], [6, "Sam", "samedi"], [0, "Dim", "dimanche"],
] as const;
const END_BEFORE_START = "La fin doit suivre le début";

function Check({ label, checked, onChange }: { readonly label: string; readonly checked: boolean; readonly onChange: (checked: boolean) => void }) {
  return (
    <label className="flex min-h-11 items-center gap-2 text-sm">
      <input type="checkbox" checked={checked} onChange={(event) => onChange(event.target.checked)} />
      {label}
    </label>
  );
}

function Hours({ start, end, onStart, onEnd }: {
  readonly start: string;
  readonly end: string;
  readonly onStart: (time: string) => void;
  readonly onEnd: (time: string) => void;
}) {
  const invalid = Boolean(start && end && end <= start);
  return (
    <div className="grid gap-1">
      <div className="grid grid-cols-2 gap-3">
        <label className="grid gap-1.5 text-sm font-medium">
          Début
          <input className={input} type="time" required value={start} onChange={(event) => onStart(event.target.value)} />
        </label>
        <label className="grid gap-1.5 text-sm font-medium">
          Fin
          <input className={input} type="time" required aria-invalid={invalid} value={end} onChange={(event) => onEnd(event.target.value)} />
        </label>
      </div>
      {invalid && <p role="alert" className="text-sm text-destructive">{END_BEFORE_START}</p>}
    </div>
  );
}

/** Les saisies non enregistrées, par créneau : elles survivent aux changements de jour et de vue. */
export type SlotDrafts = Record<string, UpdateSlotDto>;

/** Ne garde que ce qui diffère encore de la valeur connue. */
function pruned(draft: UpdateSlotDto, known: object) {
  return Object.fromEntries(
    Object.entries(draft).filter(([key, value]) => value !== (known as Record<string, unknown>)[key]),
  ) as UpdateSlotDto;
}

function SlotCard({ slot, draft = {}, onDraft }: {
  readonly slot: Slot;
  readonly draft?: UpdateSlotDto;
  readonly onDraft: (id: string, update: (draft: UpdateSlotDto) => UpdateSlotDto) => void;
}) {
  const [hoursOpen, setHoursOpen] = useState(draft.startTime !== undefined || draft.endTime !== undefined);
  const value = { ...slot, ...draft };
  const dirty = Object.keys(pruned(draft, slot)).length > 0;
  const hours = formatHours(slot.startTime, slot.endTime);
  const save = useCatalogMutation((dto: UpdateSlotDto) => slotsService.update(slot.id, dto), {
    // Ce qui a été retouché pendant l'envoi reste à enregistrer
    onSuccess: (_, sent) => {
      onDraft(slot.id, (current) => pruned(current, sent));
      toast.success("Créneau enregistré");
    },
    onError: failed,
  });
  const change = (next: UpdateSlotDto) => onDraft(slot.id, (current) => pruned({ ...current, ...next }, slot));

  function submit(event: FormEvent) {
    event.preventDefault();
    if (value.endTime <= value.startTime) return;
    save.mutate(draft, { onSuccess: () => setHoursOpen(false) });
  }

  return (
    <li className="rounded-2xl border bg-card p-4">
      <form onSubmit={submit} aria-label={`Créneau ${hours}`} className="space-y-3">
        <div className="flex items-center justify-between gap-2">
          <h3 className="font-heading text-xl text-primary">{hours}</h3>
          <Switch
            aria-label={`Créneau ${hours} actif`}
            checked={value.isActive}
            onCheckedChange={(isActive) => change({ isActive })}
          />
        </div>
        {!value.isActive && <p className="text-sm text-muted-foreground">Désactivé : ni le site ni l’admin ne le proposent.</p>}
        <div className="flex flex-wrap items-center gap-3">
          <span className="text-sm font-medium">Bouquets</span>
          <Stepper value={value.capacity} slot={hours} onChange={(capacity) => change({ capacity })} />
        </div>
        <div className="flex gap-4">
          <Check label="Livraison" checked={value.allowsDelivery} onChange={(allowsDelivery) => change({ allowsDelivery })} />
          <Check label="Retrait" checked={value.allowsPickup} onChange={(allowsPickup) => change({ allowsPickup })} />
        </div>
        {hoursOpen ? (
          <Hours
            start={value.startTime}
            end={value.endTime}
            onStart={(startTime) => change({ startTime })}
            onEnd={(endTime) => change({ endTime })}
          />
        ) : (
          <Button type="button" variant="link" className="min-h-11 px-0" onClick={() => setHoursOpen(true)}>
            Changer les heures
          </Button>
        )}
        {dirty && (
          <Button type="submit" className="min-h-11 w-full rounded-full" disabled={save.isPending}>
            Enregistrer ce créneau
          </Button>
        )}
      </form>
    </li>
  );
}

function NewSlot({ shop, weekday, day, onClose }: {
  readonly shop: Shop;
  readonly weekday: number;
  readonly day: string;
  readonly onClose: () => void;
}) {
  const [startTime, setStartTime] = useState("18:00");
  const [endTime, setEndTime] = useState("21:00");
  const [capacity, setCapacity] = useState("5");
  const [allowsDelivery, setDelivery] = useState(true);
  const [allowsPickup, setPickup] = useState(true);
  const create = useCatalogMutation(() =>
    slotsService.create({ shop, weekday, startTime, endTime, capacity: Number(capacity), allowsDelivery, allowsPickup }),
  );

  function submit(event: FormEvent) {
    event.preventDefault();
    if (endTime <= startTime) return;
    create.mutate(undefined, {
      onSuccess: () => {
        toast.success("Créneau ajouté");
        onClose();
      },
    });
  }

  return (
    <form onSubmit={submit} aria-label={`Nouveau créneau · ${day}`} className="space-y-3 rounded-2xl border bg-card p-4">
      <div className="flex items-center justify-between gap-2">
        <h3 className="font-heading text-xl text-primary">Nouveau créneau · {day}</h3>
        <Button type="button" variant="outline" size="icon" className="size-11 shrink-0 rounded-lg" aria-label="Fermer" onClick={onClose}>
          <X aria-hidden className="size-5" />
        </Button>
      </div>
      <Hours start={startTime} end={endTime} onStart={setStartTime} onEnd={setEndTime} />
      <label className="grid gap-1.5 text-sm font-medium">
        Bouquets
        <input className={input} type="number" required min="0" max="1000" value={capacity} onChange={(event) => setCapacity(event.target.value)} />
      </label>
      <div className="flex gap-4">
        <Check label="Livraison" checked={allowsDelivery} onChange={setDelivery} />
        <Check label="Retrait" checked={allowsPickup} onChange={setPickup} />
      </div>
      {create.isError && <p role="alert" className="text-destructive">{create.error.message}</p>}
      <Button type="submit" className="min-h-11 w-full rounded-full" disabled={create.isPending}>Ajouter le créneau</Button>
    </form>
  );
}

export function WeekView({ shop, weekday, onWeekday, drafts, onDraft }: {
  readonly shop: Shop;
  readonly weekday: number;
  readonly onWeekday: (weekday: number) => void;
  readonly drafts: SlotDrafts;
  readonly onDraft: (id: string, update: (draft: UpdateSlotDto) => UpdateSlotDto) => void;
}) {
  const slots = useSlots();
  const [adding, setAdding] = useState(false);
  const day = WEEK.find(([value]) => value === weekday)![2];
  const daySlots = slots.data?.filter((slot) => slot.shop === shop && slot.weekday === weekday);
  const unsaved = (slots.data ?? []).filter((slot) => Object.keys(pruned(drafts[slot.id] ?? {}, slot)).length > 0);
  // Un jour par ligne de rappel, avec la boutique quand ce n'est pas celle affichée
  const pending = [...new Set(unsaved.map((slot) =>
    `${WEEK.find(([value]) => value === slot.weekday)![2]}${slot.shop === shop ? "" : ` (${SHOP_LABELS[slot.shop]})`}`,
  ))];

  return (
    <div className="grid gap-3">
      <div role="group" aria-label="Jour de la semaine" className="grid grid-cols-7 gap-1 rounded-xl bg-secondary-fixed p-1">
        {WEEK.map(([value, short]) => (
          <button
            key={value}
            type="button"
            aria-pressed={value === weekday}
            className="min-h-11 rounded-lg border border-transparent text-sm font-medium aria-pressed:border-primary aria-pressed:bg-card aria-pressed:text-primary"
            onClick={() => {
              setAdding(false);
              onWeekday(value);
            }}
          >
            {short}
          </button>
        ))}
      </div>
      {pending.length > 0 && (
        <p role="status" className="text-sm font-medium text-destructive">Non enregistré : {pending.join(", ")}.</p>
      )}
      <h2 className="font-heading text-lg text-primary">Chaque {day}</h2>
      {slots.isPending && <ListSkeleton label="Chargement des créneaux" />}
      {slots.isError && <LoadError title="Impossible de charger les créneaux" onRetry={() => void slots.refetch()} />}
      {daySlots && !daySlots.length && !adding && (
        <EmptyState title="Aucun créneau ce jour" text={`Le site ne propose rien le ${day}.`} />
      )}
      {daySlots && daySlots.length > 0 && (
        <ul aria-label={`Créneaux du ${day}`} className="grid items-start gap-3 md:grid-cols-2 xl:grid-cols-3">
          {daySlots.map((slot) => <SlotCard key={slot.id} slot={slot} draft={drafts[slot.id]} onDraft={onDraft} />)}
        </ul>
      )}
      {daySlots && (adding ? (
        <NewSlot key={`${shop}-${weekday}`} shop={shop} weekday={weekday} day={day} onClose={() => setAdding(false)} />
      ) : (
        <Button type="button" variant="outline" className="min-h-11 rounded-full sm:justify-self-start" onClick={() => setAdding(true)}>
          Ajouter un créneau
        </Button>
      ))}
    </div>
  );
}
