"use client";

import { Header } from "@/components/shared/Header/Header";
import { EmptyState, ListSkeleton, LoadError } from "@/components/shared/LoadState";
import { SHOP_LABELS, ShopSelect } from "@/components/shared/ShopSelect";
import { Button } from "@/components/ui/button";
import { useNow } from "@/hooks/useNow";
import { useWorkshopSignal } from "@/hooks/useWorkshopSignal";
import { formatPrice } from "@/lib/format";
import { toursService } from "@/services/tours";
import type { Shop, TourOrder, Tours } from "@/types";
import type { Schemas } from "@boura/api-types";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { ArrowDown, ArrowUp } from "lucide-react";
import Link from "next/link";
import { useCallback, useState } from "react";
import { toast } from "sonner";

const shopDay = new Intl.DateTimeFormat("en-CA", { timeZone: "Africa/Tunis" });
const time = new Intl.DateTimeFormat("fr-FR", { timeZone: "Africa/Tunis", hour: "numeric", minute: "2-digit" });
const field = "min-h-11 rounded-lg border border-herbier-field bg-background px-3";

const STATUSES: Record<string, string> = { CONFIRMED: "À préparer", PREPARING: "En préparation", READY: "Prête" };
const STOPS: Record<string, string> = { OUT: "Parti", DELIVERED: "Livrée", FAILED: "Absent" };
const REASONS: Record<string, string> = {
  NOBODY: "personne sur place", ADDRESS_NOT_FOUND: "adresse introuvable", REFUSED: "bouquet refusé",
  NO_CASH: "pas la somme", OTHER: "autre raison", RECALLED: "arrêt repris par la boutique",
};

const reference = (order: TourOrder) => order.orderNumber.split("-").at(-1);
const slotKey = (start: string | null) => start ?? "";

/** Ce que l'admin a changé sur un créneau et pas encore enregistré. */
interface Draft {
  courierId?: string;
  /** Cochées pour entrer dans la tournée. */
  added: string[];
  removed: string[];
  sequence: string[];
  /** Les arrêts affichés au premier changement : pour dire s'ils ont bougé ailleurs. */
  base?: { courierId: string; ids: string[] };
}

const UNTOUCHED: Draft = { added: [], removed: [], sequence: [] };

const changed = (draft: Draft) => draft.added.length + draft.removed.length + draft.sequence.length > 0;

function Summary({ order }: { readonly order: TourOrder }) {
  return (
    <span className="min-w-0 flex-1">
      <span className="block font-semibold">n° {reference(order)} · {order.name}</span>
      <span className="block text-muted-foreground">
        {order.bouquets} bouquet{order.bouquets > 1 ? "s" : ""}{order.zone && ` · ${order.zone}`} ·{" "}
        {order.amountDue > 0 ? `${formatPrice(order.amountDue)} en espèces` : "Déjà payé"}
        {STATUSES[order.status] && ` · ${STATUSES[order.status]}`}
      </span>
      {order.isGift && order.amountDue > 0 && (
        <span className="block font-semibold text-destructive">Cadeau à régler avant le départ : le destinataire ne paie pas.</span>
      )}
    </span>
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
  const lost = draft.added.length > added.length;
  const moved = !!draft.base && draft.base.courierId === courierId
    && (draft.base.ids.length !== previous.length || draft.base.ids.some((id) => !previous.includes(id)));

  const change = (next: Partial<Draft>) => onDraft({
    ...draft, courierId,
    base: draft.base?.courierId === courierId ? draft.base : courierId ? { courierId, ids: previous } : undefined,
    ...next,
  });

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

  function move(index: number, offset: 1 | -1) {
    const ids = stops.map((order) => order.id);
    [ids[index], ids[index + offset]] = [ids[index + offset], ids[index]];
    change({ sequence: ids });
  }

  function remove(order: TourOrder) {
    change(draft.added.includes(order.id)
      ? { added: draft.added.filter((id) => id !== order.id) }
      : { removed: [...draft.removed, order.id] });
  }

  if (!orders.length) {
    return <EmptyState title="Aucune livraison sur ce créneau" text="Choisissez un autre créneau ou un autre jour." />;
  }
  const others = data.couriers.filter((item) => item.id !== courierId && stopsOf(item.id).length > 0);

  return (
    <div className="grid gap-4 lg:grid-cols-2">
      <section aria-label="À affecter" className="space-y-2">
        <h2 className="font-heading text-lg text-primary">À affecter · {free.length}</h2>
        {!free.length && <p className="text-sm text-muted-foreground">Tout est affecté.</p>}
        <ul className="space-y-2">
          {free.map((order) => {
            const failed = order.delivery?.status === "FAILED" ? order.delivery : null;
            const stranded = order.delivery?.stranded ? order.delivery : null;
            return (
              <li key={order.id} className="rounded-xl border bg-card p-3 text-sm">
                <label className="flex min-h-11 items-start gap-3">
                  <input type="checkbox" className="mt-1 size-5" disabled={!courier?.available}
                    checked={draft.added.includes(order.id)}
                    onChange={(event) => change(event.target.checked
                      ? { added: [...draft.added, order.id] }
                      : { added: draft.added.filter((id) => id !== order.id) })} />
                  <Summary order={order} />
                </label>
                {stranded && (
                  <p className="mt-1 text-destructive">
                    Chez {stranded.courierName}, qui ne peut plus répondre : cochez pour la reprendre.
                  </p>
                )}
                {failed && (
                  <p className="mt-1 text-destructive">
                    {failed.closedAt && `À ${time.format(new Date(failed.closedAt))} : `}
                    {REASONS[failed.failureReason ?? "OTHER"]}{failed.failureNote && ` (${failed.failureNote})`} ·{" "}
                    {failed.courierName}. <Link href={`/orders/${order.id}`} className="underline">À replanifier</Link>
                  </p>
                )}
              </li>
            );
          })}
        </ul>
      </section>

      <section aria-label="Tournée" className="space-y-3 rounded-xl border bg-card p-4 text-sm">
        <h2 className="font-heading text-lg text-primary">Tournée</h2>
        {!data.couriers.length ? (
          <p>
            Aucun compte livreur actif. <Link href="/team" className="text-primary underline">Créer un compte livreur</Link>
          </p>
        ) : (
          <label className="grid gap-1.5 font-medium">
            Livreur
            <select className={field} value={courierId ?? ""} disabled={save.isPending}
              onChange={(event) => onDraft({ ...draft, courierId: event.target.value, removed: [], sequence: [], base: undefined })}>
              {!courierId && <option value="">Choisissez un livreur</option>}
              {data.couriers.map((item) => (
                <option key={item.id} value={item.id}>
                  {item.name}
                  {!item.available ? " · accès fermé" : item.accessEndsOn && ` · jusqu’au ${item.accessEndsOn.split("-").reverse().join("/")}`}
                </option>
              ))}
            </select>
          </label>
        )}
        {others.length > 0 && (
          <p className="text-muted-foreground">
            Aussi sur ce créneau : {others.map((item) => `${item.name} (${stopsOf(item.id).length})`).join(", ")}.
          </p>
        )}
        {(moved || lost) && (
          <p role="status" className="rounded-lg bg-muted p-2 font-medium">
            La liste a changé ailleurs : vérifiez la tournée avant d’enregistrer.
          </p>
        )}
        <ol aria-label="Arrêts" className="space-y-2">
          {gone.map((order) => (
            <li key={order.id} className="flex items-start gap-3 rounded-lg bg-muted p-3">
              <Summary order={order} />
              <span className="font-semibold">
                {order.delivery!.failureReason === "RECALLED" ? "Repris" : STOPS[order.delivery!.status]}
              </span>
            </li>
          ))}
          {stops.map((order, index) => (
            <li key={order.id} className="flex items-center gap-2 rounded-lg border p-2">
              <span aria-hidden className="w-5 text-center font-semibold">{gone.length + index + 1}</span>
              <Summary order={order} />
              <Button type="button" variant="outline" className="size-11 rounded-full" aria-label={`Monter la n° ${reference(order)}`}
                disabled={index === 0 || save.isPending} onClick={() => move(index, -1)}>
                <ArrowUp aria-hidden className="size-4" />
              </Button>
              <Button type="button" variant="outline" className="size-11 rounded-full" aria-label={`Descendre la n° ${reference(order)}`}
                disabled={index === stops.length - 1 || save.isPending} onClick={() => move(index, 1)}>
                <ArrowDown aria-hidden className="size-4" />
              </Button>
              <button type="button" className="min-h-11 text-primary underline" aria-label={`Retirer la n° ${reference(order)}`}
                disabled={save.isPending} onClick={() => remove(order)}>
                Retirer
              </button>
            </li>
          ))}
        </ol>
        {!stops.length && !gone.length && <p className="text-muted-foreground">Cochez des commandes pour composer la tournée.</p>}
        {save.isError && <p role="alert" className="text-destructive">{save.error.message}</p>}
        {courier && (
          <Button type="button" className="min-h-11 w-full rounded-full" disabled={save.isPending || !changed(draft)}
            onClick={() => save.mutate({
              courierId: courier.id, date: data.date, shop: data.shop, slotStart: slot.start,
              orderIds: stops.map((order) => order.id), previous,
            })}>
            {added.length ? `Affecter à ${courier.name}` : "Enregistrer la tournée"}
          </Button>
        )}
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
        <p className="text-muted-foreground">Affecter les livraisons d’un créneau</p>
        <div className="flex flex-wrap items-end gap-3">
          <label className="grid gap-1.5 text-sm font-medium">
            Jour
            <input type="date" className={field} value={date}
              onChange={(event) => event.target.value && setDate(event.target.value === today ? undefined : event.target.value)} />
          </label>
          <ShopSelect value={shop} onChange={setShop} />
        </div>
        {elsewhere && (
          <p role="status" className="rounded-lg bg-muted p-2 text-sm font-medium">
            Des choix faits sur un autre créneau, un autre jour ou une autre boutique ne sont pas enregistrés.
          </p>
        )}
        {tours.isPending && <ListSkeleton label="Chargement des tournées" />}
        {tours.isError && (
          <LoadError title={data ? "La liste n’a pas pu être actualisée" : "Impossible de charger les tournées"}
            onRetry={() => void tours.refetch()} />
        )}
        {data && !tours.isError && !slots.length && (
          <EmptyState title={`Aucune livraison à ${SHOP_LABELS[shop]}`} text="Choisissez une autre boutique ou un autre jour." />
        )}
        {data && slot && (
          <>
            <div role="group" aria-label="Créneau" className="flex flex-wrap gap-2">
              {slots.map((item) => (
                <Button key={slotKey(item.start)} type="button" className="min-h-11 rounded-full"
                  variant={item === slot ? "default" : "outline"} aria-pressed={item === slot}
                  onClick={() => setSlot(slotKey(item.start))}>
                  {item.start ? `${item.start} – ${item.end ?? ""}` : "Heure libre"} ·{" "}
                  {data.orders.filter((order) => slotKey(order.slotStart) === slotKey(item.start) && order.status !== "DELIVERED").length}
                </Button>
              ))}
            </div>
            <SlotTour key={keyOf(slot.start)} data={data} slot={slot} draft={drafts[keyOf(slot.start)] ?? UNTOUCHED}
              onDraft={(draft) => setDrafts((current) => ({ ...current, [keyOf(slot.start)]: draft }))} />
          </>
        )}
      </main>
    </>
  );
}
