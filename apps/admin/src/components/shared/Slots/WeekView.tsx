"use client";

import { FieldError } from "@/components/shared/FieldError";

import { Segmented } from "@/components/shared/Segmented";
import { EmptyState, ListSkeleton, ListError } from "@/components/shared/LoadState";
import { Button } from "@/components/ui/button";
import { SHOP_LABELS } from "@/components/shared/ShopSelect";
import { formatHours, formatShortDay } from "@/lib/format";
import { useCatalogMutation, useSlotCalendar, useSlots } from "@/queries/slots";
import { slotsService } from "@/services/slots";
import type { Shop, Slot, UpdateSlotDto } from "@/types";
import { X } from "lucide-react";
import { useRef, useState, type FormEvent } from "react";
import { toast } from "sonner";
import { dayName, pruned, WEEK, type SlotDrafts } from "./drafts";
import { failed } from "./failed";
import { Stepper } from "./Stepper";

const input = "min-h-11 w-full rounded-lg border border-input bg-card px-3 py-2 text-foreground";
const END_BEFORE_START = "La fin doit suivre le début";

function Check({ label, checked, onChange, disabled }: { readonly label: string; readonly checked: boolean; readonly onChange: (checked: boolean) => void; readonly disabled?: boolean }) {
  return (
    <label className="flex min-h-11 items-center gap-2 text-sm">
      <input type="checkbox" className="size-5 accent-primary" disabled={disabled} checked={checked} onChange={(event) => onChange(event.target.checked)} />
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
      {invalid && <FieldError>{END_BEFORE_START}</FieldError>}
    </div>
  );
}

function SlotCard({ slot, draft = {}, onDraft, date, exception }: {
  readonly slot: Slot;
  readonly draft?: UpdateSlotDto;
  readonly onDraft: (id: string, update: (draft: UpdateSlotDto) => UpdateSlotDto) => void;
  readonly date: string;
  /** La capacité propre à la date de la vue « Un jour » : la semaine type ne la change pas. */
  readonly exception?: number;
}) {
  const title = useRef<HTMLHeadingElement>(null);
  const [hoursOpen, setHoursOpen] = useState(draft.startTime !== undefined || draft.endTime !== undefined);
  const value = { ...slot, ...draft };
  const dirty = Object.keys(pruned(draft, slot)).length > 0;
  const hours = formatHours(slot.startTime, slot.endTime);
  const save = useCatalogMutation((dto: UpdateSlotDto) => slotsService.update(slot.id, dto), {
    networkMode: "always",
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
    <li className={`rounded-2xl border bg-card p-4 ${dirty ? "border-warning" : ""}`}>
      <form onSubmit={submit} aria-label={`Créneau ${hours}`} className="space-y-3">
        <h3 ref={title} tabIndex={-1} className="font-heading text-xl text-primary outline-none">{hours}</h3>
        {!value.isActive && <p className="text-sm text-muted-foreground">Désactivé : ni le site ni l’admin ne le proposent.</p>}
        <div className="flex flex-wrap items-center gap-3">
          <span className="text-sm font-medium">Bouquets</span>
          <Stepper value={value.capacity} slot={hours} busy={save.isPending} onChange={(capacity) => change({ capacity })} />
        </div>
        <div className="flex flex-wrap gap-x-4">
          <Check disabled={save.isPending} label="Ouvert" checked={value.isActive} onChange={(isActive) => change({ isActive })} />
          <Check disabled={save.isPending} label="Livraison" checked={value.allowsDelivery} onChange={(allowsDelivery) => change({ allowsDelivery })} />
          <Check disabled={save.isPending} label="Retrait" checked={value.allowsPickup} onChange={(allowsPickup) => change({ allowsPickup })} />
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
          <div className="space-y-2">
            <p role="status" className="text-sm font-semibold text-warning-ink">
              Non enregistré{value.capacity !== slot.capacity && ` · avant : ${slot.capacity} bouquets`}
            </p>
            {/* Un créneau désactivé n'est vendu à aucune date, valeur à part ou non */}
            {exception !== undefined && (
              <p className="text-sm text-muted-foreground">
                {value.isActive
                  ? `Le ${formatShortDay(date)} garde sa capacité : ${exception}.`
                  : `Le ${formatShortDay(date)} ne proposera plus ce créneau non plus, malgré sa capacité à part.`}
              </p>
            )}
            <div className="flex flex-wrap gap-2">
              <Button type="submit" className="h-auto min-h-11 flex-[1_1_12rem] rounded-full py-2 whitespace-normal" disabled={save.isPending}>
                Enregistrer pour tous les {dayName(slot.weekday)}s
              </Button>
              <Button type="button" variant="neutral" className="min-h-11 rounded-full" disabled={save.isPending} onClick={() => {
                onDraft(slot.id, () => ({}));
                setHoursOpen(false);
                title.current?.focus();
              }}>
                Annuler
              </Button>
            </div>
          </div>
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
      {create.isError && <FieldError>{create.error.message}</FieldError>}
      <Button type="submit" className="min-h-11 w-full rounded-full" disabled={create.isPending}>Ajouter le créneau</Button>
    </form>
  );
}

export function WeekView({ shop, date, weekday, onWeekday, drafts, onDraft }: {
  readonly shop: Shop;
  readonly date: string;
  readonly weekday: number;
  readonly onWeekday: (weekday: number) => void;
  readonly drafts: SlotDrafts;
  readonly onDraft: (id: string, update: (draft: UpdateSlotDto) => UpdateSlotDto) => void;
}) {
  const slots = useSlots();
  const [adding, setAdding] = useState(false);
  const calendar = useSlotCalendar(date, shop);
  const day = dayName(weekday);
  const daySlots = slots.data?.filter((slot) => slot.shop === shop && slot.weekday === weekday);
  const exception = (id: string) =>
    calendar.data?.[0]?.slots.find((slot) => slot.slotId === id && slot.exception)?.capacity;

  return (
    <div className="grid gap-3">
      <Segmented
        label="Jour de la semaine"
        options={WEEK.map(([value, short]) => [value, short] as const)}
        value={weekday}
        onChange={(value) => {
          setAdding(false);
          onWeekday(value);
        }}
      />
      <h2 className="font-heading text-lg text-primary">Tous les {day}s à {SHOP_LABELS[shop]}</h2>
      {slots.isPending && <ListSkeleton label="Chargement des créneaux" />}
      {slots.isError && <ListError title="Impossible de charger les créneaux" onRetry={() => void slots.refetch()} />}
      {daySlots && !daySlots.length && !adding && (
        <EmptyState title="Aucun créneau ce jour" text={`Le site ne propose rien le ${day}.`} />
      )}
      {daySlots && daySlots.length > 0 && (
        <ul aria-label={`Créneaux du ${day}`} className="grid items-start gap-3 md:grid-cols-2 xl:grid-cols-3">
          {daySlots.map((slot) => <SlotCard key={slot.id} slot={slot} draft={drafts[slot.id]} onDraft={onDraft} date={date} exception={exception(slot.id)} />)}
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
