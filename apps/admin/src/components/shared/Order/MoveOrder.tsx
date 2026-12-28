"use client";

import { FieldError } from "@/components/shared/FieldError";

import { Notice } from "@/components/shared/Notice";
import { ShopSelect } from "@/components/shared/ShopSelect";
import { chipClass } from "@/components/shared/Segmented";
import { Button } from "@/components/ui/button";
import { capitalize, formatHour, formatHours } from "@/lib/format";
import { cn } from "@/lib/utils";
import { useCatalogMutation, useSlotCalendar } from "@/queries/slots";
import { orderKeys } from "@/queries/orders";
import { slotsService } from "@/services/slots";
import type { Order, Shop } from "@/types";
import { useQueryClient } from "@tanstack/react-query";
import { Clock } from "lucide-react";
import { useRef, useState, type FormEvent } from "react";
import { toast } from "sonner";
import { FormSheet } from "@/components/shared/FormSheet";
import { placesLabel } from "./ReservationSlots";

const shopDay = new Intl.DateTimeFormat("en-CA", { timeZone: "Africa/Tunis" });
const short = new Intl.DateTimeFormat("fr-FR", { timeZone: "UTC", weekday: "short", day: "numeric" });
const long = new Intl.DateTimeFormat("fr-FR", { timeZone: "UTC", weekday: "short", day: "numeric", month: "short" });

const plus = (date: string, days: number) => new Date(Date.parse(date) + days * 86_400_000).toISOString().slice(0, 10);

/** Changer la date ou le créneau d'une commande encore ouverte, dans un volet. */
export function MoveOrder({ order, onMoved, label = "Déplacer" }: {
  readonly order: Order;
  readonly onMoved: () => void;
  /** Le texte du bouton qui ouvre le volet. */
  readonly label?: string;
}) {
  const current = order.deliveryDate?.slice(0, 10) ?? "";
  const today = shopDay.format(new Date());
  const [open, setOpen] = useState(false);
  const [date, setDate] = useState(current >= today ? current : today);
  const [other, setOther] = useState(false);
  const [slotId, setSlotId] = useState("");
  const [overbook, setOverbook] = useState(false);
  const [shop, setShop] = useState<Shop>(order.shop);
  const trigger = useRef<HTMLButtonElement>(null);
  const queryClient = useQueryClient();
  const calendar = useSlotCalendar(open ? date : "", shop);
  const move = useCatalogMutation(() =>
    slotsService.reschedule(order.id, { deliveryDate: date, slotId, overbook: overbook || undefined }),
  );

  const days = calendar.data?.[0];
  const slots = (days?.slots ?? []).filter((slot) =>
    order.deliveryType === "LIVRAISON" ? slot.allowsDelivery : slot.allowsPickup,
  );
  const isCurrent = (id: string) => id === order.slotId && date === current;
  const selected = slots.find((slot) => slot.slotId === slotId && !isCurrent(slot.slotId));
  // Une réservation sans article compte pour une place, comme côté API
  const places = Math.max(1, order.items?.reduce((sum, item) => sum + item.quantity, 0) ?? 0);
  const full = selected ? selected.capacity - selected.taken < places : false;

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
      void queryClient.invalidateQueries({ queryKey: ["tours"] });
      toast.success(`Commande déplacée au ${long.format(new Date(date))}, ${formatHours(selected.startTime, selected.endTime)}.`);
      setOpen(false);
    } catch {
      // Le message de l'API s'affiche sous le formulaire
    }
  }

  return (
    <>
      <Button ref={trigger} type="button" variant="outline" onClick={() => { move.reset(); setOpen(true); }}>
        <Clock aria-hidden />
        {label}
      </Button>
      {open && (
        <FormSheet
          side
          title={`Déplacer n° ${order.orderNumber.split("-").pop()}`}
          description={order.customerName}
          pending={move.isPending}
          triggerRef={trigger}
          onClose={() => setOpen(false)}
          onSubmit={submit}
          footer={
            <Button type="submit" size="lg" className="w-full" disabled={!selected || move.isPending || (full && !overbook)}>
              {selected ? `Déplacer au ${short.format(new Date(date))} · ${formatHour(selected.startTime)}` : "Choisir un créneau"}
            </Button>
          }
        >
          <div className="rounded-xl bg-rose-soft p-3">
            <p className="text-xs font-semibold text-mauve uppercase">Actuellement</p>
            <p className="font-semibold first-letter:uppercase">
              {current ? long.format(new Date(current)) : "Sans date"}
              {order.slotStart && order.slotEnd && ` · ${formatHours(order.slotStart, order.slotEnd)}`}
              {` · ${order.deliveryType === "MAGASIN" ? "Retrait" : "Livraison"}`}
            </p>
          </div>
          <fieldset className="grid gap-2">
            <legend className="mb-1.5 font-medium">Nouvelle date</legend>
            <div className="flex flex-wrap gap-2">
              {[0, 1, 2].map((offset) => {
                const value = plus(today, offset);
                return (
                  <button key={value} type="button" className={chipClass} aria-pressed={!other && date === value} onClick={() => { setOther(false); pick(value); }}>
                    {offset === 0 ? "Aujourd’hui" : capitalize(short.format(new Date(value)))}
                  </button>
                );
              })}
              <button type="button" className={chipClass} aria-pressed={other} onClick={() => setOther(true)}>Autre date</button>
            </div>
            {other && (
              <input type="date" aria-label="Autre date" min={today} className="min-h-11 rounded-lg border border-input bg-card px-3" value={date}
                onChange={(event) => event.target.value && pick(event.target.value)} />
            )}
          </fieldset>
          <ShopSelect label="Boutique qui prépare" value={shop} onChange={(next) => { setShop(next); setSlotId(""); }} />
          {days?.closed ? (
            <p role="status">Journée fermée. Choisissez une autre date.</p>
          ) : (
            <fieldset className="grid gap-2">
              <legend className="sr-only">Créneau</legend>
              {slots.map((slot) => (
                <label key={slot.slotId}
                  className={cn("flex min-h-14 cursor-pointer items-center gap-3 rounded-xl border px-3 py-2",
                    selected?.slotId === slot.slotId && "border-primary bg-rose-soft", isCurrent(slot.slotId) && "cursor-default text-muted-foreground")}>
                  <input type="radio" name="move-slot" className="size-5 shrink-0 accent-primary" disabled={isCurrent(slot.slotId)}
                    checked={selected?.slotId === slot.slotId} onChange={() => { setSlotId(slot.slotId); setOverbook(false); }} />
                  <span>
                    <span className="block font-semibold">{formatHours(slot.startTime, slot.endTime)}</span>
                    <span className="block text-muted-foreground">
                      {isCurrent(slot.slotId) ? "Créneau actuel" : placesLabel(slot)}
                    </span>
                  </span>
                </label>
              ))}
            </fieldset>
          )}
          {calendar.isFetching && <p role="status">Chargement…</p>}
          {calendar.isError && <p role="alert" className="text-destructive">Créneaux indisponibles.</p>}
          {full && (
            <label className="flex min-h-11 items-center gap-3 rounded-xl bg-warning-soft px-3 font-semibold text-warning-ink">
              <input type="checkbox" className="size-5 accent-primary" checked={overbook} onChange={(event) => setOverbook(event.target.checked)} />
              Dépasser la capacité (gérant)
            </label>
          )}
          {order.status === "AWAITING_PAYMENT" ? (
            <p className="text-muted-foreground">La date de paiement peut être avancée. Le client reçoit alors les nouvelles instructions.</p>
          ) : order.customerEmail ? (
            <p className="text-muted-foreground">Le client reçoit le nouveau créneau par e-mail.</p>
          ) : (
            <Notice tone="ochre">Pas d’e-mail : prévenez-le sur WhatsApp après le déplacement.</Notice>
          )}
          {move.isError && <FieldError>{move.error.message}</FieldError>}
        </FormSheet>
      )}
    </>
  );
}
