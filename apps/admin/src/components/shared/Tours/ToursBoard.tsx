"use client";

import { Header } from "@/components/shared/Header/Header";
import { EmptyState, ListSkeleton, ListError } from "@/components/shared/LoadState";
import { Notice } from "@/components/shared/Notice";
import { OrderStatusBadge } from "@/components/shared/Order/StatusBadge";
import { chipClass } from "@/components/shared/Segmented";
import { DatePickerButton, DayStrip } from "@/components/shared/Tours/DayStrip";
import { LateDeliveries } from "@/components/shared/Tours/LateDeliveries";
import { SHOP_LABELS, ShopSelect } from "@/components/shared/ShopSelect";
import { Badge, type Tone } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { useMediaQuery } from "@/hooks/useMediaQuery";
import { useNow } from "@/hooks/useNow";
import { useWorkshopSignal } from "@/hooks/useWorkshopSignal";
import { addDaysTo, formatHour, formatHours, formatInstantHour, formatPrice } from "@/lib/format";
import { changed, collectible, review, settle, titleOf, tourChanges, UNTOUCHED, type Draft, type TourChange } from "@/lib/tour-changes";
import { cn } from "@/lib/utils";
import { toursService } from "@/services/tours";
import type { Shop, TourOrder, Tours } from "@/types";
import type { Schemas } from "@boura/api-types";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { ArrowLeft, ArrowRight, CalendarDays, Check, ChevronDown, ChevronUp, TriangleAlert, Truck, Undo2, X, type LucideIcon } from "lucide-react";
import Link from "next/link";
import { useCallback, useEffect, useRef, useState } from "react";
import { flushSync } from "react-dom";
import { toast } from "sonner";

const shopDay = new Intl.DateTimeFormat("en-CA", { timeZone: "Africa/Tunis" });
const STOPS: Record<"OUT" | "DELIVERED" | "FAILED" | "RECALLED", { label: string; tone: Tone; icon: LucideIcon }> = {
  OUT: { label: "Parti", tone: "mauve", icon: Truck },
  DELIVERED: { label: "Livrée", tone: "green", icon: Check },
  FAILED: { label: "Absent", tone: "red", icon: TriangleAlert },
  RECALLED: { label: "Repris", tone: "ochre", icon: Undo2 },
};
const REASONS: Record<string, string> = {
  NOBODY: "personne sur place", ADDRESS_NOT_FOUND: "adresse introuvable", REFUSED: "bouquet refusé",
  NO_CASH: "pas la somme", OTHER: "autre raison", RECALLED: "arrêt repris par la boutique",
};

const reference = (order: TourOrder) => order.orderNumber.split("-").at(-1);
const unpaidGift = (order: TourOrder) => order.isGift && order.amountDue > 0;
const slotKey = (start: string | null) => start ?? "";
const longDay = new Intl.DateTimeFormat("fr-FR", { timeZone: "UTC", weekday: "long", day: "numeric" });
const dayName = (date: string) => longDay.format(new Date(date));
/** À confier à un livreur : ni livrée, ni déjà dans une tournée qui tient. */
const toAssign = (order: TourOrder) => order.status !== "DELIVERED"
  && (!order.delivery || order.delivery.status === "FAILED" || order.delivery.stranded);

function GiftWarning() {
  return <Notice tone="red" className="mt-2">Cadeau à régler avant le départ : le destinataire ne paie pas.</Notice>;
}

/** Une commande à cocher : ce qu'il faut pour choisir le livreur. */
function Summary({ order }: { readonly order: TourOrder }) {
  return (
    <span className="min-w-0 flex-1">
      <span className="flex flex-wrap items-start justify-between gap-x-2 gap-y-1">
        <span className="text-base font-semibold">{titleOf(order)}</span>
        <OrderStatusBadge status={order.status} size="sm" />
      </span>
      <span className="block text-muted-foreground">
        {order.name} · {order.bouquets} bouquet{order.bouquets > 1 ? "s" : ""}
      </span>
      <span className={order.amountDue > 0 ? "block font-bold text-primary" : "block text-muted-foreground"}>
        {order.amountDue > 0 ? `${formatPrice(order.amountDue)} en espèces` : "Déjà payé"}
      </span>
    </span>
  );
}

/** Un arrêt de la tournée : son rang, et ce qui le distingue des autres. */
function Stop({ order, rank, mark, children }: {
  readonly order: TourOrder;
  readonly rank: number;
  readonly mark?: "added" | "foreign";
  readonly children: React.ReactNode;
}) {
  return (
    <li className={cn("rounded-xl border p-2", mark === "foreign" && "border-warning-ink")}>
      <div className="flex flex-wrap items-center gap-2">
        <span aria-hidden className="grid size-8 shrink-0 place-items-center rounded-full bg-rose-soft font-bold text-primary">{rank}</span>
        <span className="min-w-40 flex-1">
          <span className="block font-semibold">{titleOf(order)}</span>
          <span className="block text-muted-foreground">{order.name}</span>
          {order.amountDue > 0 && <span className="block font-bold text-primary">{formatPrice(order.amountDue)} en espèces</span>}
          {/* Un arrêt prêt n’a rien à signaler */}
          {(order.status === "CONFIRMED" || order.status === "PREPARING") && <OrderStatusBadge status={order.status} size="sm" />}
          {mark === "added" && <span className="block text-xs font-bold text-destructive">Ajout non enregistré</span>}
          {mark === "foreign" && <span className="block text-xs font-bold text-warning-ink">Ajoutée sur un autre appareil</span>}
        </span>
        <span className="ml-auto flex items-center gap-2">{children}</span>
      </div>
      {unpaidGift(order) && <GiftWarning />}
    </li>
  );
}

/** Ce qui ne doit pas se perdre de vue en passant des commandes à la tournée. */
function TourSummary({ courierName, count, amount, start, children }: {
  readonly courierName: string;
  readonly count: number;
  readonly amount: number;
  readonly start: string;
  readonly children?: React.ReactNode;
}) {
  return (
    <div className="flex items-center gap-4 rounded-2xl border border-primary bg-card p-4 lg:col-span-2">
      <dl aria-label="Résumé de la tournée" className="grid flex-1 grid-cols-2 gap-x-4 gap-y-2 md:flex md:gap-8">
        {[["Livreur", courierName], ["Arrêts", `${count} arrêt${count > 1 ? "s" : ""}`],
          ["À collecter", formatPrice(amount / 100)], ["Départ", start]].map(([label, value]) => (
          <div key={label}>
            <dt className="text-sm text-muted-foreground">{label}</dt>
            <dd className="font-semibold text-primary tabular-nums">{value}</dd>
          </div>
        ))}
      </dl>
      {children}
    </div>
  );
}

function SlotTour({ data, slot, draft, onDraft }: {
  readonly data: Tours;
  readonly slot: Tours["slots"][number];
  readonly draft: Draft;
  readonly onDraft: (draft: Draft) => void;
}) {
  const queryClient = useQueryClient();
  const orders = data.orders.filter((order) => slotKey(order.slotStart) === slotKey(slot.start));
  const stopsOf = (courierId: string) => orders
    .filter((order) => order.delivery?.courierId === courierId)
    .sort((a, b) => a.delivery!.position - b.delivery!.position);
  const courierId = draft.courierId
    ?? orders.find((order) => order.delivery?.status === "ASSIGNED" && !order.delivery.stranded)?.delivery?.courierId
    ?? data.couriers.find((courier) => courier.available)?.id;
  const courier = data.couriers.find((item) => item.id === courierId);
  const mine = courierId ? stopsOf(courierId) : [];
  const assigned = mine.filter((order) => order.delivery!.status === "ASSIGNED");
  const gone = mine.filter((order) => order.delivery!.status !== "ASSIGNED");
  // Libres : sans arrêt, après un échec, ou chez un livreur qui ne peut plus répondre
  const free = orders.filter((order) =>
    order.status !== "DELIVERED" && (!order.delivery || order.delivery.status === "FAILED"
      || (order.delivery.stranded && order.delivery.courierId !== courierId)));

  const previous = assigned.map((order) => order.id);
  const kept = assigned.filter((order) => !draft.removed.includes(order.id));
  const added = draft.added.flatMap((id) => free.filter((order) => order.id === id));
  // Hors de l'ordre choisi, un arrêt garde sa place d'arrivée, après les autres
  const rank = (order: TourOrder) => {
    const index = draft.sequence.indexOf(order.id);
    return index < 0 ? draft.sequence.length : index;
  };
  const stops = [...kept, ...added].sort((a, b) => rank(a) - rank(b));
  const pending = tourChanges({
    draft, orders: data.orders, slotStart: slot.start, courierId, courierName: courier?.name ?? "",
    previous, free: free.map((order) => order.id),
  });
  const settled = settle(draft, previous, free.map((order) => order.id));
  useEffect(() => {
    if (settled !== draft) onDraft(settled);
  });
  const known = () => Object.fromEntries(orders.map((order) => [order.id, order]));

  function change(next: Partial<Draft>) {
    const draftNext: Draft = {
      ...draft, courierId,
      base: draft.base && draft.base.courierId === courierId
        ? { ...draft.base, orders: { ...draft.base.orders, ...known() } }
        : courierId ? { courierId, ids: previous, orders: known() } : undefined,
      ...next,
    };
    // Revenu à rien de modifié : les départs suivants n'auront rien à faire revoir
    onDraft(changed(draftNext) ? draftNext : { ...draftNext, base: undefined });
  }

  // Sur mobile, deux temps : cocher, puis ordonner
  const [composing, setComposing] = useState(false);
  const composeButton = useRef<HTMLButtonElement>(null);
  const closeButton = useRef<HTMLButtonElement>(null);
  function step(next: boolean) {
    flushSync(() => setComposing(next));
    (next ? closeButton : composeButton).current?.focus();
  }
  // Sur le document : le bouton qui avait le focus peut avoir disparu (« Retirer ») ou s’être désactivé
  useEffect(() => {
    if (!composing) return;
    function close(event: KeyboardEvent) {
      if (event.key !== "Escape" || event.defaultPrevented) return;
      flushSync(() => setComposing(false));
      composeButton.current?.focus();
    }
    document.addEventListener("keydown", close);
    return () => document.removeEventListener("keydown", close);
  }, [composing]);

  const save = useMutation({
    mutationFn: (dto: Schemas["SaveTourDto"]) => toursService.save(dto),
    onSuccess: (day, dto) => {
      queryClient.setQueryData(["tours", dto.date, dto.shop], day);
      onDraft({ ...UNTOUCHED, courierId: dto.courierId });
      toast.success("Tournée enregistrée");
    },
    // Dans les options : le message passe même si l'écran a changé entre-temps
    onError: (error) => {
      toast.error(error.message);
      void queryClient.invalidateQueries({ queryKey: ["tours"] });
    },
  });

  const reviewBox = useRef<HTMLDivElement>(null);
  const wide = useMediaQuery("(min-width: 1024px)");
  function showChanges() {
    flushSync(() => setComposing(true));
    reviewBox.current?.focus();
    reviewBox.current?.scrollIntoView?.({ block: "nearest" });
  }
  function resolve(item: TourChange, keep?: boolean) {
    save.reset();
    // Le bouton touché disparaît : le focus reste sur l'encadré, ou sur la tournée
    flushSync(() => onDraft(review(draft, item, keep)));
    (reviewBox.current ?? closeButton.current)?.focus();
  }
  // Sur ordinateur, le geste est dans le résumé ; sur téléphone, sous le pouce
  const actionClass = "rounded-full max-lg:h-14 max-lg:w-full max-lg:text-base";
  const action = courier && (pending.length ? (
    <Button type="button" variant="outline" className={actionClass} onClick={showChanges}>
      <TriangleAlert aria-hidden className="size-4" />
      Revoir {pending.length} changement{pending.length > 1 ? "s" : ""}
    </Button>
  ) : (
    <Button type="button" className={actionClass} // Un accès fermé ne reçoit aucune commande de plus
      disabled={save.isPending || !changed(draft) || (added.length > 0 && !courier.available)}
      onClick={() => save.mutate({
        courierId: courier.id, date: data.date, shop: data.shop, slotStart: slot.start,
        orderIds: stops.map((order) => order.id), previous,
      })}>
      {added.length ? `Affecter à ${courier.name}` : "Enregistrer la tournée"}
    </Button>
  ));
  const thumb = "max-lg:fixed max-lg:inset-x-0 max-lg:bottom-0 max-lg:z-10 max-lg:border-t max-lg:bg-card max-lg:p-4 max-lg:pb-[max(1rem,env(safe-area-inset-bottom))]";
  // Les arrêts pas encore finis : partis compris, leur somme reste à recevoir
  const ahead = [...gone.filter((order) => order.delivery!.status === "OUT"), ...stops];

  function move(index: number, offset: 1 | -1) {
    const ids = stops.map((order) => order.id);
    [ids[index], ids[index + offset]] = [ids[index + offset], ids[index]];
    change({ sequence: ids });
  }

  function remove(order: TourOrder) {
    // Ajoutée ici et déjà enregistrée ailleurs : la retirer demande aussi de la sortir de la tournée
    change({
      added: draft.added.filter((id) => id !== order.id),
      removed: previous.includes(order.id) ? [...draft.removed, order.id] : draft.removed,
    });
  }

  if (!orders.length) {
    return <EmptyState title="Aucune livraison sur ce créneau" text="Choisissez un autre créneau ou un autre jour." />;
  }
  const others = data.couriers.filter((item) => item.id !== courierId && stopsOf(item.id).length > 0);

  return (
    <div className="grid items-start gap-4 max-lg:pb-24 lg:grid-cols-2">
      {courier && (
        <TourSummary courierName={courier.name} count={gone.length + stops.length}
          amount={ahead.reduce((sum, order) => sum + collectible(order), 0)}
          start={[SHOP_LABELS[data.shop], slot.start && formatHour(slot.start)].filter(Boolean).join(" · ")}>
          {wide && action}
        </TourSummary>
      )}
      <section aria-label="À affecter" className={cn("space-y-2", composing && "max-lg:hidden")}>
        <h2 className="font-heading text-lg text-primary">À affecter · {free.length}</h2>
        {!free.length && <p className="text-sm text-muted-foreground">Tout est affecté.</p>}
        {/* Dit ici pourquoi les cases sont grisées : sur mobile, le choix du livreur est au second temps */}
        {!!free.length && !courier?.available && (
          <Notice tone="ochre">
            {data.couriers.some((item) => item.available)
              ? `${courier ? `L’accès de ${courier.name} est fermé` : "Aucun livreur choisi"} : choisissez un autre livreur dans la tournée.`
              : <>Aucun livreur disponible. <Link href="/team" className="underline">Voir l’équipe</Link></>}
          </Notice>
        )}
        <ul className="space-y-2">
          {free.map((order) => {
            const failed = order.delivery?.status === "FAILED" ? order.delivery : null;
            const stranded = order.delivery?.stranded ? order.delivery : null;
            return (
              <li key={order.id} className="rounded-xl border bg-card p-3 text-sm has-checked:border-primary">
                <label className="flex min-h-11 cursor-pointer items-start gap-3">
                  <input type="checkbox" className="mt-1 size-5 shrink-0 accent-primary" // Une case déjà cochée reste décochable
                    disabled={!courier?.available && !draft.added.includes(order.id)}
                    checked={draft.added.includes(order.id)}
                    onChange={(event) => change(event.target.checked
                      ? { added: [...draft.added, order.id] }
                      : { added: draft.added.filter((id) => id !== order.id) })} />
                  <Summary order={order} />
                </label>
                {unpaidGift(order) && <GiftWarning />}
                {stranded && (
                  <Notice tone="red" className="mt-2">
                    Chez {stranded.courierName}, qui ne peut plus répondre : cochez pour la reprendre.
                  </Notice>
                )}
                {failed && (
                  <Notice tone="red" className="mt-2">
                    {failed.closedAt && `À ${formatInstantHour(failed.closedAt)} : `}
                    {REASONS[failed.failureReason ?? "OTHER"]}{failed.failureNote && ` (${failed.failureNote})`} ·{" "}
                    {failed.courierName}. <Link href={`/orders/${order.id}`} className="underline">À replanifier</Link>
                  </Notice>
                )}
              </li>
            );
          })}
        </ul>
        <div className={cn("lg:hidden", thumb)}>
          <Button ref={composeButton} type="button" className={actionClass} onClick={() => step(true)}>
            Composer la tournée · {stops.length}
          </Button>
        </div>
      </section>

      <section aria-label="Tournée" className={cn("space-y-3 rounded-xl border bg-card p-4 text-sm", !composing && "max-lg:hidden")}>
        <div className="flex items-start justify-between gap-2">
          <div>
            <h2 className="font-heading text-lg text-primary">Tournée</h2>
            {slot.start && <p className="text-muted-foreground lg:hidden">{formatHours(slot.start, slot.end ?? slot.start)}</p>}
          </div>
          <Button ref={closeButton} type="button" variant="outline" className="min-h-11 rounded-full lg:hidden"
            aria-label="Revenir aux commandes à affecter" onClick={() => step(false)}>
            <ArrowLeft aria-hidden className="size-4" />À affecter
          </Button>
        </div>
        {!data.couriers.length ? (
          <p>
            Aucun compte livreur actif. <Link href="/team" className="text-primary underline">Créer un compte livreur</Link>
          </p>
        ) : (
          <div role="group" aria-label="Livreur" className="space-y-1.5">
            <p aria-hidden className="font-medium">Livreur</p>
            <div className="flex flex-wrap gap-2">
              {data.couriers.map((item) => (
                // Un accès fermé ne reçoit rien de plus ; ses arrêts restent consultables
                <button key={item.id} type="button" className={chipClass} aria-pressed={item.id === courierId}
                  disabled={save.isPending || (!item.available && !stopsOf(item.id).length)}
                  onClick={() => item.id !== courierId && onDraft({
                    ...draft, courierId: item.id, removed: [], sequence: [], foreign: [], reviewed: false,
                    // Consulter n'est pas modifier : sans case cochée, rien à comparer
                    base: draft.added.length ? {
                      courierId: item.id, orders: known(),
                      ids: stopsOf(item.id).filter((order) => order.delivery!.status === "ASSIGNED").map((order) => order.id),
                    } : undefined,
                  })}>
                  {item.name}
                  {!item.available
                    ? " · accès fermé"
                    : item.accessEndsOn && ` · jusqu’au ${item.accessEndsOn.slice(5).split("-").reverse().join("/")}`}
                </button>
              ))}
            </div>
          </div>
        )}
        {others.length > 0 && (
          <p className="text-muted-foreground">
            Aussi sur ce créneau : {others.map((item) => `${item.name} (${stopsOf(item.id).length})`).join(", ")}.
          </p>
        )}
        {pending.length > 0 ? (
          <div ref={reviewBox} tabIndex={-1} role="alert"
            className="rounded-2xl border-2 border-warning-ink bg-warning-soft/40 p-4 outline-offset-2 focus-visible:outline-2 focus-visible:outline-ring">
            <h3 className="font-heading text-lg text-primary">
              {pending.length > 1 ? `${pending.length} arrêts ont changé ailleurs` : "1 arrêt a changé ailleurs"}
            </h3>
            {save.isError && <p className="font-semibold text-destructive">Rien n’a été enregistré. Votre sélection est gardée.</p>}
            <p>Revoyez chaque arrêt avant d’enregistrer la tournée.</p>
            <ul aria-label="Changements" className="divide-y divide-warning-ink/30">
              {pending.map((item) => (
                <li key={`${item.kind}-${item.id}`} className="space-y-2 pt-3 not-last:pb-3">
                  <p><span className="block font-semibold">{item.title}</span>{item.text}</p>
                  <div className="flex flex-wrap gap-2">
                    {item.kind === "joined" ? (
                      <>
                        <Button type="button" variant="outline" className="min-h-11 rounded-full" onClick={() => resolve(item, true)}>Garder</Button>
                        <Button type="button" variant="neutral" className="min-h-11 rounded-full" onClick={() => resolve(item, false)}>Retirer</Button>
                      </>
                    ) : (
                      <Button type="button" variant="neutral" className="min-h-11 rounded-full" onClick={() => resolve(item)}>Compris</Button>
                    )}
                  </div>
                </li>
              ))}
            </ul>
          </div>
        ) : draft.reviewed && (
          <Notice tone="teal">Changements revus.{changed(draft) && " Vous pouvez enregistrer la tournée."}</Notice>
        )}
        <ol aria-label="Arrêts" className="space-y-2">
          {gone.map((order, index) => {
            const state = STOPS[order.delivery!.failureReason === "RECALLED" ? "RECALLED" : order.delivery!.status as "OUT"];
            return (
              <Stop key={order.id} order={order} rank={index + 1}>
                <Badge tone={state.tone} icon={state.icon} size="sm">{state.label}</Badge>
              </Stop>
            );
          })}
          {stops.map((order, index) => (
            <Stop key={order.id} order={order} rank={gone.length + index + 1}
              mark={draft.added.includes(order.id) ? "added" : draft.foreign?.includes(order.id) ? "foreign" : undefined}>
              <Button type="button" variant="outline" size="icon" className="rounded-full" aria-label={`Monter la n° ${reference(order)}`}
                disabled={index === 0 || save.isPending} onClick={() => move(index, -1)}>
                <ChevronUp aria-hidden className="size-5" />
              </Button>
              <Button type="button" variant="outline" size="icon" className="rounded-full" aria-label={`Descendre la n° ${reference(order)}`}
                disabled={index === stops.length - 1 || save.isPending} onClick={() => move(index, 1)}>
                <ChevronDown aria-hidden className="size-5" />
              </Button>
              <Button type="button" variant="ghost" size="icon" className="rounded-full text-primary" aria-label={`Retirer la n° ${reference(order)}`}
                disabled={save.isPending} onClick={() => remove(order)}>
                <X aria-hidden className="size-5" />
              </Button>
            </Stop>
          ))}
        </ol>
        {!stops.length && !gone.length && <p className="text-muted-foreground">Cochez des commandes pour composer la tournée.</p>}
        {save.isError && !pending.length && <Notice tone="red">{save.error.message}</Notice>}
        {!wide && <div className={thumb}>{action}</div>}
      </section>
    </div>
  );
}

export function ToursBoard() {
  const today = shopDay.format(useNow());
  // Sans jour choisi, l'écran suit aujourd'hui, minuit compris
  const [chosenDate, setDate] = useState<string>();
  const date = chosenDate ?? today;
  const [shop, setShop] = useState<Shop>("MIDOUN");
  const [chosenSlot, setSlot] = useState<string>();
  // Gardés par jour, boutique et créneau : en changer ne perd aucun choix
  const [drafts, setDrafts] = useState<Record<string, Draft>>({});
  const tours = useQuery({
    queryKey: ["tours", date, shop],
    queryFn: () => toursService.day(date, shop),
    staleTime: 0,
    refetchInterval: 30_000,
  });
  // La bande part d'aujourd'hui et avance par pages : le jour choisi y est toujours
  const size = useMediaQuery("(min-width: 768px)") ? 7 : 4;
  const offset = Math.round((Date.parse(date) - Date.parse(today)) / 86_400_000);
  const from = addDaysTo(today, Math.floor(offset / size) * size);
  const dates = Array.from({ length: size }, (_, index) => addDaysTo(from, index));
  const week = useQuery({
    queryKey: ["tours", "days", from, shop],
    queryFn: () => toursService.days(from, shop),
    staleTime: 0,
    refetchInterval: 30_000,
  });
  const counts = new Map(week.data?.map((day) => [day.date, day.deliveries]));
  const next = week.data?.find((day) => day.date > date && day.deliveries > 0);
  const pick = (value: string) => setDate(value === today ? undefined : value);
  const queryClient = useQueryClient();
  const refresh = useCallback(() => void queryClient.invalidateQueries({ queryKey: ["tours"] }), [queryClient]);
  useWorkshopSignal(refresh);

  const data = tours.data;
  const slots = data?.slots ?? [];
  const slot = slots.find((item) => slotKey(item.start) === chosenSlot)
    ?? slots.find((item) => data?.orders.some((order) => slotKey(order.slotStart) === slotKey(item.start)))
    ?? slots[0];
  const keyOf = (start: string | null) => `${date}|${shop}|${slotKey(start)}`;
  const elsewhere = Object.entries(drafts).some(([key, draft]) => changed(draft) && key !== (slot && keyOf(slot.start)));

  return (
    <>
      <Header title="Tournées" />
      <main className="space-y-4 p-4 sm:p-6">
        <div className="flex flex-wrap items-end justify-between gap-3">
          <p className="text-muted-foreground">Affecter les livraisons d’un créneau</p>
          <div className="flex items-end gap-2 max-sm:w-full">
            <DatePickerButton date={date} onDate={pick} />
            <div className="min-w-0 flex-1 sm:w-64"><ShopSelect value={shop} onChange={setShop} /></div>
          </div>
        </div>
        <DayStrip dates={dates} selected={date} today={today} counts={counts} unit="livraison" onDate={pick} />
        {date === today && <LateDeliveries shop={shop} today={today} />}
        {elsewhere && (
          <Notice tone="ochre">Des choix faits sur un autre créneau, un autre jour ou une autre boutique ne sont pas enregistrés.</Notice>
        )}
        {tours.isPending && <ListSkeleton label="Chargement des tournées" />}
        {tours.isError && (
          <ListError title={data ? "La liste n’a pas pu être actualisée" : "Impossible de charger les tournées"}
            onRetry={() => void tours.refetch()} />
        )}
        {data && !tours.isError && !data.orders.length && (
          <EmptyState
            title={`Aucune livraison ${date === today ? "aujourd’hui" : dayName(date)} à ${SHOP_LABELS[shop]}`}
            text={next
              ? `Prochaine : ${dayName(next.date)}${next.start ? `, ${formatHours(next.start, next.end ?? next.start)}` : ""}.`
              : "Choisissez une autre boutique ou un autre jour."}
            icon={CalendarDays}
          >
            {next && (
              <Button type="button" className="rounded-full" onClick={() => pick(next.date)}>
                Voir {dayName(next.date)} · {next.deliveries} livraison{next.deliveries > 1 ? "s" : ""}
                <ArrowRight aria-hidden className="size-4" />
              </Button>
            )}
          </EmptyState>
        )}
        {data && slot && data.orders.length > 0 && (
          <>
            <div role="group" aria-label="Créneau" className="grid grid-cols-3 gap-2 md:gap-3">
              {slots.map((item) => {
                const orders = data.orders.filter((order) => slotKey(order.slotStart) === slotKey(item.start));
                const waiting = orders.filter(toAssign).length;
                return (
                  <button key={slotKey(item.start)} type="button" aria-pressed={item === slot}
                    onClick={() => setSlot(slotKey(item.start))}
                    className="min-h-11 cursor-pointer rounded-2xl border bg-card px-2 py-2 text-center focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring aria-pressed:border-primary aria-pressed:bg-rose md:px-4 md:text-left">
                    <span className="block font-semibold">
                      {item.start ? formatHours(item.start, item.end ?? item.start) : "Heure libre"}
                    </span>
                    <span className="block text-sm text-muted-foreground">
                      {!orders.length ? "Aucune livraison" : waiting ? `${waiting} à affecter` : "Tout est affecté"}
                    </span>
                  </button>
                );
              })}
            </div>
            <SlotTour key={keyOf(slot.start)} data={data} slot={slot} draft={drafts[keyOf(slot.start)] ?? UNTOUCHED}
              onDraft={(draft) => setDrafts((current) => ({ ...current, [keyOf(slot.start)]: draft }))} />
          </>
        )}
      </main>
    </>
  );
}
