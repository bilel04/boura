"use client";

import { ShopSelect } from "@/components/shared/ShopSelect";
import { Header } from "@/components/shared/Header/Header";
import { Button } from "@/components/ui/button";
import { useCatalogMutation, useSlotCalendar, useSlots } from "@/queries/slots";
import { slotsService } from "@/services/slots";
import type { CalendarSlot, ClosedDay, Shop, Slot } from "@/types";
import { format } from "date-fns";
import Link from "next/link";
import { useState, type FormEvent, type ReactNode } from "react";
import { toast } from "sonner";

const input = "min-h-11 w-full rounded-lg border border-herbier-field bg-background px-3 py-2 text-foreground";
// Lundi d'abord ; 0 reste dimanche pour l'API
const WEEK = [
  [1, "Lundi"], [2, "Mardi"], [3, "Mercredi"], [4, "Jeudi"], [5, "Vendredi"], [6, "Samedi"], [0, "Dimanche"],
] as const;

const failed = (error: unknown) =>
  toast.error(error instanceof Error ? error.message : "Enregistrement impossible");

function Field({ label, children }: { readonly label: string; readonly children: ReactNode }) {
  return <label className="grid gap-1 text-xs font-medium">{label}{children}</label>;
}

function Check({ label, checked, onChange }: { readonly label: string; readonly checked: boolean; readonly onChange: (checked: boolean) => void }) {
  return (
    <label className="flex min-h-11 items-center gap-2 text-sm">
      <input type="checkbox" checked={checked} onChange={(e) => onChange(e.target.checked)} />
      {label}
    </label>
  );
}

function SlotForm({ slot, weekday, day, shop }: { readonly slot?: Slot; readonly weekday: number; readonly day: string; readonly shop: Shop }) {
  const [startTime, setStartTime] = useState(slot?.startTime ?? "09:00");
  const [endTime, setEndTime] = useState(slot?.endTime ?? "12:00");
  const [capacity, setCapacity] = useState(String(slot?.capacity ?? 5));
  const [allowsDelivery, setDelivery] = useState(slot?.allowsDelivery ?? true);
  const [allowsPickup, setPickup] = useState(slot?.allowsPickup ?? true);
  const [isActive, setActive] = useState(slot?.isActive ?? true);
  const save = useCatalogMutation(() => {
    const dto = { startTime, endTime, capacity: Number(capacity), allowsDelivery, allowsPickup, isActive };
    return slot ? slotsService.update(slot.id, dto) : slotsService.create({ shop, weekday, ...dto });
  });

  async function submit(event: FormEvent) {
    event.preventDefault();
    try {
      await save.mutateAsync(undefined);
      toast.success(slot ? "Créneau enregistré" : "Créneau ajouté");
    } catch (error) {
      failed(error);
    }
  }

  return (
    <form
      onSubmit={submit}
      aria-label={slot ? `${day} ${slot.startTime}` : `${day}, nouveau créneau`}
      className="flex flex-wrap items-end gap-3"
    >
      <Field label="Début"><input className={input} type="time" required value={startTime} onChange={(e) => setStartTime(e.target.value)} /></Field>
      <Field label="Fin"><input className={input} type="time" required value={endTime} onChange={(e) => setEndTime(e.target.value)} /></Field>
      <Field label="Bouquets"><input className={`${input} w-24`} type="number" required min="0" max="1000" value={capacity} onChange={(e) => setCapacity(e.target.value)} /></Field>
      <Check label="Livraison" checked={allowsDelivery} onChange={setDelivery} />
      <Check label="Retrait" checked={allowsPickup} onChange={setPickup} />
      <Check label="Actif" checked={isActive} onChange={setActive} />
      <Button type="submit" variant={slot ? "outline" : "default"} className="min-h-11 rounded-full" disabled={save.isPending}>
        {slot ? "Enregistrer" : "Ajouter"}
      </Button>
    </form>
  );
}

function DaySlot({ slot, date, closed }: { readonly slot: CalendarSlot; readonly date: string; readonly closed: boolean }) {
  const [capacity, setCapacity] = useState(String(slot.capacity));
  const save = useCatalogMutation((value: number | null) =>
    slotsService.setDay(slot.slotId, date, { capacity: value }),
  );
  const apply = (value: number | null) =>
    save.mutateAsync(value).then(() => toast.success("Capacité du jour enregistrée"), failed);

  return (
    <form
      aria-label={`${date} ${slot.startTime}`}
      className="flex flex-wrap items-end gap-3"
      onSubmit={(event) => {
        event.preventDefault();
        void apply(Number(capacity));
      }}
    >
      <p className="min-h-11 content-center text-sm font-semibold">
        {slot.startTime} – {slot.endTime} · {slot.taken} pris
      </p>
      <Field label="Capacité ce jour-là">
        <input className={`${input} w-24`} type="number" required min="0" max="1000" value={capacity} onChange={(e) => setCapacity(e.target.value)} />
      </Field>
      <Button type="submit" variant="outline" className="min-h-11 rounded-full" disabled={closed || save.isPending}>
        Changer
      </Button>
      {slot.exception && (
        <Button type="button" variant="link" className="min-h-11" disabled={save.isPending} onClick={() => void apply(null)}>
          Revenir à la semaine type
        </Button>
      )}
    </form>
  );
}

function Exceptions({ shop }: { readonly shop: Shop }) {
  const [date, setDate] = useState(() => format(new Date(), "yyyy-MM-dd"));
  const [closed, setClosed] = useState<ClosedDay>();
  const [both, setBoth] = useState(false);
  const calendar = useSlotCalendar(date, shop);
  const close = useCatalogMutation(slotsService.closeDay);
  const reopen = useCatalogMutation(slotsService.reopenDay);
  const slots = calendar.data?.[0]?.slots ?? [];
  const isClosed = calendar.data?.[0]?.closed ?? false;

  return (
    <section aria-labelledby="exceptions" className="space-y-3 rounded-2xl border bg-card p-4">
      <h2 id="exceptions" className="font-heading text-lg text-primary">Une date en particulier</h2>
      <div className="flex flex-wrap items-end gap-3">
        <Field label="Date">
          <input
            className={input}
            type="date"
            value={date}
            onChange={(e) => {
              setDate(e.target.value);
              setClosed(undefined);
            }}
          />
        </Field>
        <Button
          variant="outline"
          className="min-h-11 rounded-full"
          disabled={!date || close.isPending}
          onClick={() => close.mutateAsync({ date, shop: both ? undefined : shop }).then(setClosed, failed)}
        >
          Fermer cette journée
        </Button>
        <Check label="Les deux boutiques" checked={both} onChange={setBoth} />
        <Button
          variant="link"
          className="min-h-11"
          disabled={!date || reopen.isPending}
          onClick={() => reopen.mutateAsync({ date, shop: both ? undefined : shop }).then(() => setClosed(undefined), failed)}
        >
          Rouvrir
        </Button>
      </div>
      {closed && (
        <div role="status" className="rounded-xl bg-[var(--secondary-container)] p-3 text-sm">
          <p className="font-semibold">
            Journée fermée. {closed.orders.length ? "Commandes déjà prises, à prévenir ou déplacer :" : "Aucune commande ce jour-là."}
          </p>
          <ul>
            {closed.orders.map((order) => (
              <li key={order.id}>
                <Link className="underline" href={`/orders/${order.id}`}>
                  {order.orderNumber} · {order.customerName}
                </Link>{" "}
                · {order.customerPhone}
                {order.startTime && ` · ${order.startTime}`}
              </li>
            ))}
          </ul>
        </div>
      )}
      {isClosed && !closed && <p role="status" className="text-sm font-semibold">Journée fermée : rouvrez-la pour changer les capacités.</p>}
      {calendar.isFetching && <p className="text-sm">Chargement…</p>}
      {!calendar.isFetching && !slots.length && <p className="text-sm text-muted-foreground">Aucun créneau ce jour-là.</p>}
      {slots.map((slot) => (
        <DaySlot key={`${date}-${slot.slotId}-${slot.capacity}`} slot={slot} date={date} closed={isClosed} />
      ))}
    </section>
  );
}

export function SlotsView() {
  const slots = useSlots();
  const [shop, setShop] = useState<Shop>("MIDOUN");
  const shopSlots = slots.data?.filter((slot) => slot.shop === shop);
  return (
    <>
      <Header title="Créneaux" />
      <main className="grid gap-3 bg-herbier-canvas px-4 pt-2 pb-6 sm:px-6">
        <ShopSelect value={shop} onChange={setShop} />
        <Exceptions key={shop} shop={shop} />
        <h2 className="font-heading text-lg text-primary">Semaine type</h2>
        {slots.isPending && <p>Chargement…</p>}
        {slots.isError && (
          <Button variant="outline" onClick={() => void slots.refetch()}>Recharger les créneaux</Button>
        )}
        {shopSlots &&
          WEEK.map(([weekday, day]) => (
            <details key={weekday} className="rounded-2xl border bg-card p-4">
              <summary className="min-h-11 cursor-pointer content-center font-semibold">
                {day} · {shopSlots.filter((slot) => slot.weekday === weekday && slot.isActive).length} créneau(x)
              </summary>
              <div className="space-y-4 pt-3">
                {shopSlots
                  .filter((slot) => slot.weekday === weekday)
                  .map((slot) => <SlotForm key={slot.id} slot={slot} weekday={weekday} day={day} shop={shop} />)}
                <div className="border-t pt-3">
                  <p className="pb-2 text-sm font-medium">Nouveau créneau</p>
                  <SlotForm key={shop} weekday={weekday} day={day} shop={shop} />
                </div>
              </div>
            </details>
          ))}
      </main>
    </>
  );
}
