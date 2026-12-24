"use client";

import { ShopSelect } from "@/components/shared/ShopSelect";
import { Button } from "@/components/ui/button";
import { useCatalogMutation, useSlotCalendar } from "@/queries/slots";
import { orderKeys } from "@/queries/orders";
import { slotsService } from "@/services/slots";
import type { Order, Shop } from "@/types";
import { useQueryClient } from "@tanstack/react-query";
import { useState, type FormEvent } from "react";
import { toast } from "sonner";

const shopDay = new Intl.DateTimeFormat("en-CA", { timeZone: "Africa/Tunis" });
const short = new Intl.DateTimeFormat("fr-FR", { timeZone: "UTC", weekday: "short", day: "numeric" });
const long = new Intl.DateTimeFormat("fr-FR", { timeZone: "UTC", weekday: "short", day: "numeric", month: "short" });

const plus = (date: string, days: number) => new Date(Date.parse(date) + days * 86_400_000).toISOString().slice(0, 10);

/** Changer la date ou le créneau d'une commande encore ouverte. */
export function MoveOrder({ order, onMoved }: { readonly order: Order; readonly onMoved: () => void }) {
  const current = order.deliveryDate?.slice(0, 10) ?? "";
  const today = shopDay.format(new Date());
  const [open, setOpen] = useState(false);
  const [date, setDate] = useState(current >= today ? current : today);
  const [other, setOther] = useState(false);
  const [slotId, setSlotId] = useState("");
  const [overbook, setOverbook] = useState(false);
  const [shop, setShop] = useState<Shop>(order.shop);
  const queryClient = useQueryClient();
  const calendar = useSlotCalendar(open ? date : "", shop);
  const move = useCatalogMutation(() =>
    slotsService.reschedule(order.id, { deliveryDate: date, slotId, overbook: overbook || undefined }),
  );

  if (!open) {
    return (
      <Button type="button" variant="outline" className="min-h-11 rounded-full" onClick={() => setOpen(true)}>
        Déplacer
      </Button>
    );
  }

  const days = calendar.data?.[0];
  const slots = (days?.slots ?? []).filter((slot) =>
    order.deliveryType === "LIVRAISON" ? slot.allowsDelivery : slot.allowsPickup,
  );
  const isCurrent = (id: string) => id === order.slotId && date === current;
  const selected = slots.find((slot) => slot.slotId === slotId && !isCurrent(slot.slotId));
  const full = selected ? selected.taken >= selected.capacity : false;

  function pick(nextDate: string) {
    setDate(nextDate);
    setSlotId("");
    setOverbook(false);
  }

  async function submit(event: FormEvent) {
    event.preventDefault();
    if (!selected) return;
    try {
      await move.mutateAsync(undefined);
      // Sans e-mail, le message du nouveau créneau s'ouvre tout de suite
      if (!order.customerEmail && order.customerPhone) onMoved();
      await queryClient.invalidateQueries({ queryKey: orderKeys.all });
      toast.success(`Commande déplacée au ${long.format(new Date(date))}, ${selected.startTime} – ${selected.endTime}.`);
      setOpen(false);
    } catch {
      // Le message de l'API s'affiche sous le formulaire
    }
  }

  const chip = "min-h-11 rounded-full border border-herbier-field px-3 aria-pressed:border-primary aria-pressed:bg-primary aria-pressed:text-primary-foreground";

  return (
    <form onSubmit={submit} aria-label="Déplacer la commande" className="grid gap-3 rounded-xl border p-3">
      <p>
        <span className="block text-xs font-medium uppercase">Actuellement</span>
        {current ? long.format(new Date(current)) : "Sans date"}
        {order.slotStart && order.slotEnd && ` · ${order.slotStart} – ${order.slotEnd}`}
      </p>
      <fieldset className="grid gap-2">
        <legend className="mb-1 font-medium">Nouvelle date</legend>
        <div className="flex flex-wrap gap-2">
          {[0, 1, 2].map((offset) => {
            const value = plus(today, offset);
            return (
              <button key={value} type="button" className={chip} aria-pressed={!other && date === value} onClick={() => { setOther(false); pick(value); }}>
                {offset === 0 ? "Aujourd’hui" : short.format(new Date(value))}
              </button>
            );
          })}
          <button type="button" className={chip} aria-pressed={other} onClick={() => setOther(true)}>Autre date</button>
        </div>
        {other && (
          <input type="date" aria-label="Autre date" min={today} className="min-h-11 rounded-lg border border-herbier-field bg-background px-3" value={date}
            onChange={(event) => event.target.value && pick(event.target.value)} />
        )}
      </fieldset>
      <ShopSelect label="Boutique qui prépare" value={shop} onChange={(next) => { setShop(next); setSlotId(""); }} />
      {days?.closed ? (
        <p role="status">Journée fermée. Choisissez une autre date.</p>
      ) : (
        <fieldset className="grid gap-1">
          <legend className="sr-only">Créneau</legend>
          {slots.map((slot) => (
            <label key={slot.slotId} className="flex min-h-11 items-center gap-2 rounded-lg border px-3">
              <input type="radio" name="move-slot" disabled={isCurrent(slot.slotId)} checked={selected?.slotId === slot.slotId}
                onChange={() => { setSlotId(slot.slotId); setOverbook(false); }} />
              <span className="font-medium">{slot.startTime} – {slot.endTime}</span>
              <span className="ml-auto text-muted-foreground">
                {isCurrent(slot.slotId)
                  ? "Créneau actuel"
                  : slot.taken >= slot.capacity
                    ? `Complet · ${slot.taken} pris sur ${slot.capacity}`
                    : `${slot.capacity - slot.taken} place${slot.capacity - slot.taken > 1 ? "s" : ""} sur ${slot.capacity}`}
              </span>
            </label>
          ))}
        </fieldset>
      )}
      {calendar.isFetching && <p role="status">Chargement…</p>}
      {calendar.isError && <p role="alert" className="text-destructive">Créneaux indisponibles.</p>}
      {/* Le nombre de bouquets n'est pas toujours connu ici : la case reste proposée */}
      {selected && (
        <label className="flex min-h-11 items-center gap-2">
          <input type="checkbox" checked={overbook} onChange={(event) => setOverbook(event.target.checked)} />
          {full ? "Dépasser la capacité (gérant)" : "Dépasser la capacité s’il n’y a plus assez de places"}
        </label>
      )}
      <p className="text-muted-foreground">
        {order.status === "AWAITING_PAYMENT"
          ? "La date de paiement peut être avancée. Le client reçoit alors les nouvelles instructions."
          : order.customerEmail
            ? "Le client reçoit le nouveau créneau par e-mail."
            : "Pas d’e-mail : prévenez-le sur WhatsApp après le déplacement."}
      </p>
      {move.isError && <p role="alert" className="text-destructive">{move.error.message}</p>}
      <div className="flex flex-wrap justify-end gap-2">
        <Button type="button" variant="outline" className="min-h-11 rounded-full" onClick={() => setOpen(false)}>
          Fermer
        </Button>
        <Button type="submit" className="min-h-11 rounded-full" disabled={!selected || move.isPending || (full && !overbook)}>
          {selected ? `Déplacer au ${short.format(new Date(date))} · ${selected.startTime}` : "Choisir un créneau"}
        </Button>
      </div>
    </form>
  );
}
