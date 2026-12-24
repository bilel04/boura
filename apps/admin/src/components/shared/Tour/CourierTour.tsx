"use client";

import { Header } from "@/components/shared/Header/Header";
import { SHOP_LABELS } from "@/components/shared/ShopSelect";
import { Button } from "@/components/ui/button";
import { describeAction, useCourierQueue, type CourierAction, type NewCourierAction } from "@/hooks/useCourierQueue";
import { useWorkshopSignal } from "@/hooks/useWorkshopSignal";
import { formatPrice } from "@/lib/format";
import { useCurrentUser } from "@/lib/session";
import { courierService } from "@/services/tours";
import type { CourierStop, CourierTour as TourData, FailureReason } from "@/types";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useCallback, useState, type FormEvent } from "react";

const field = "min-h-11 w-full rounded-lg border border-herbier-field bg-background px-3 py-2";
const big = "min-h-12 flex-1 rounded-full";
const time = new Intl.DateTimeFormat("fr-FR", { timeZone: "Africa/Tunis", hour: "numeric", minute: "2-digit" });
const heading = new Intl.DateTimeFormat("fr-FR", { timeZone: "UTC", weekday: "long", day: "numeric", month: "long" });

const REASONS: [FailureReason, string][] = [
  ["NOBODY", "Personne sur place"],
  ["ADDRESS_NOT_FOUND", "Adresse introuvable"],
  ["REFUSED", "Refuse le bouquet"],
  ["NO_CASH", "N’a pas la somme"],
  ["OTHER", "Autre raison"],
];
const reasonLabel = (reason: string | null) =>
  REASONS.find(([value]) => value === reason)?.[1] ?? "Repris par la boutique";

const referenceOf = (stop: CourierStop) => stop.orderNumber.split("-").at(-1)!;
const slotLabel = (stop: CourierStop) =>
  stop.slotStart ? `${stop.slotStart} – ${stop.slotEnd ?? ""}` : "Heure libre";
const isOpen = (stop: CourierStop) =>
  !stop.cancelled && (stop.status === "ASSIGNED" || stop.status === "OUT");

type ShownStop = CourierStop & { waiting: boolean };

/** L'arrêt tel qu'il sera une fois les actions en attente envoyées. */
function withPending(stop: CourierStop, queue: CourierAction[]): ShownStop {
  return queue
    .filter((action) => action.deliveryId === stop.id)
    .reduce<ShownStop>((shown, action) => {
      if (action.kind === "depart") return { ...shown, status: "OUT", waiting: true };
      const closed = {
        ...shown, waiting: true, closedAt: action.at, amountDue: 0,
        address: null, phone: null, zone: null, landmark: null,
      };
      return action.kind === "deliver"
        ? { ...closed, status: "DELIVERED", deliveredTo: action.deliveredTo ?? null, collected: action.collected ?? 0 }
        : { ...closed, status: "FAILED", failureReason: (action.reason ?? null) as FailureReason | null };
    }, { ...stop, waiting: false });
}

function DeliverForm({ stop, onSubmit, onBack }: {
  readonly stop: CourierStop;
  readonly onSubmit: (deliveredTo: string, collected: number) => void;
  readonly onBack: () => void;
}) {
  const [deliveredTo, setDeliveredTo] = useState("");
  // La somme cochée, pas une simple case : si elle change, il faut recocher
  const [received, setReceived] = useState<number | null>(null);
  const [tried, setTried] = useState(false);
  const due = stop.amountDue;
  const confirmed = due === 0 || received === due;
  const named = deliveredTo.trim().length >= 2;

  function submit(event: FormEvent) {
    event.preventDefault();
    setTried(true);
    if (named && confirmed) onSubmit(deliveredTo.trim(), due);
  }

  return (
    <form onSubmit={submit} noValidate className="grid gap-3 border-t pt-3">
      <h3 className="font-heading text-lg text-primary">Remise au destinataire</h3>
      <label className="grid gap-1.5 font-medium">
        Remis à
        <input className={field} value={deliveredTo} maxLength={100} autoComplete="off" autoFocus
          aria-invalid={tried && !named} onChange={(event) => setDeliveredTo(event.target.value)} />
        {tried && !named && <span role="alert" className="font-normal text-destructive">Indiquez qui a reçu le bouquet</span>}
      </label>
      {due > 0 && (
        <div>
          <label className="flex min-h-11 items-center gap-3 font-medium">
            <input type="checkbox" className="size-5" checked={received === due}
              onChange={(event) => setReceived(event.target.checked ? due : null)} />
            J’ai reçu {formatPrice(due)} en espèces
          </label>
          {received !== null && received !== due && (
            <p role="alert" className="text-destructive">Le montant à encaisser a changé : vérifiez et cochez à nouveau.</p>
          )}
          {tried && received === null && <p role="alert" className="text-destructive">Cochez la somme reçue</p>}
        </div>
      )}
      <div className="flex gap-2">
        <Button type="button" variant="outline" className="min-h-12 rounded-full" onClick={onBack}>Retour</Button>
        <Button type="submit" className={big}>Confirmer la remise</Button>
      </div>
    </form>
  );
}

function FailForm({ onSubmit, onBack }: {
  readonly onSubmit: (reason: FailureReason, note: string) => void;
  readonly onBack: () => void;
}) {
  const [reason, setReason] = useState<FailureReason>();
  const [note, setNote] = useState("");
  const [tried, setTried] = useState(false);

  function submit(event: FormEvent) {
    event.preventDefault();
    setTried(true);
    if (reason) onSubmit(reason, note.trim());
  }

  return (
    <form onSubmit={submit} noValidate className="grid gap-3 border-t pt-3">
      <h3 className="font-heading text-lg text-primary">Non remis</h3>
      <fieldset>
        <legend className="font-medium">Pourquoi ?</legend>
        {REASONS.map(([value, label]) => (
          <label key={value} className="flex min-h-11 items-center gap-3">
            <input type="radio" name="reason" className="size-5" checked={reason === value} onChange={() => setReason(value)} />
            {label}
          </label>
        ))}
      </fieldset>
      {tried && !reason && <p role="alert" className="text-destructive">Choisissez une raison</p>}
      <label className="grid gap-1.5 font-medium">
        Précision
        <textarea className={field} maxLength={300} value={note} onChange={(event) => setNote(event.target.value)} />
      </label>
      <div className="flex gap-2">
        <Button type="button" variant="outline" className="min-h-12 rounded-full" onClick={onBack}>Retour</Button>
        <Button type="submit" className={big}>Signaler à la boutique</Button>
      </div>
    </form>
  );
}

function StopDetails({ stop, form, onForm, onAction }: {
  readonly stop: ShownStop;
  readonly form: "deliver" | "fail" | null;
  readonly onForm: (form: "deliver" | "fail" | null) => void;
  readonly onAction: (action: Omit<NewCourierAction, "deliveryId" | "reference">) => void;
}) {
  const map = [stop.address, stop.zone, "Djerba"].filter(Boolean).join(", ");
  return (
    <div className="space-y-3">
      <div>
        <p className="font-semibold">
          Pour {stop.name} · {stop.bouquets} bouquet{stop.bouquets > 1 ? "s" : ""}
        </p>
        <p className="break-words">{stop.address}{stop.zone && `, ${stop.zone}`}</p>
        {stop.landmark && <p className="break-words text-muted-foreground">Repère : {stop.landmark}</p>}
      </div>
      <div className="flex gap-2">
        {stop.phone && (
          <Button asChild variant="outline" className={big}>
            <a href={`tel:${stop.phone}`}>Appeler</a>
          </Button>
        )}
        <Button asChild variant="outline" className={big}>
          <a href={`https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(map)}`} target="_blank" rel="noreferrer">
            Itinéraire
          </a>
        </Button>
      </div>
      {stop.amountDue > 0 ? (
        <p className="rounded-lg bg-muted p-3">
          <span className="block text-xs font-semibold uppercase">À encaisser en espèces</span>
          <span className="text-2xl font-bold tabular-nums">{formatPrice(stop.amountDue)}</span>
        </p>
      ) : !stop.blocked && <p>Déjà payé : rien à encaisser.</p>}
      {stop.blocked && <p role="alert" className="rounded-lg bg-error-container p-3 text-on-error-container">{stop.blocked}</p>}
      {stop.status === "ASSIGNED" && (
        <>
          {!stop.ready && <p className="text-muted-foreground">Le bouquet n’est pas encore prêt.</p>}
          <Button type="button" className="min-h-12 w-full rounded-full" disabled={!stop.ready || !!stop.blocked}
            onClick={() => onAction({ kind: "depart" })}>
            Je pars
          </Button>
        </>
      )}
      {stop.status === "OUT" && !form && (
        <div className="flex gap-2">
          <Button type="button" className={big} onClick={() => onForm("deliver")}>Remis à…</Button>
          <Button type="button" variant="outline" className={big} onClick={() => onForm("fail")}>Absent</Button>
        </div>
      )}
      {stop.status === "OUT" && form === "deliver" && (
        <DeliverForm stop={stop} onBack={() => onForm(null)}
          onSubmit={(deliveredTo, collected) => onAction({ kind: "deliver", deliveredTo, collected })} />
      )}
      {stop.status === "OUT" && form === "fail" && (
        <FailForm onBack={() => onForm(null)}
          onSubmit={(reason, note) => onAction({ kind: "fail", reason, note: note || undefined })} />
      )}
    </div>
  );
}

function Tour({ userId }: { readonly userId: string }) {
  const queryClient = useQueryClient();
  const tour = useQuery({
    queryKey: ["courier-tour", userId],
    queryFn: courierService.tour,
    staleTime: 0,
    // Le filet quand le temps réel se tait ; c'est aussi ce qui fait changer de jour
    refetchInterval: 30_000,
  });
  const refresh = useCallback(() => void queryClient.invalidateQueries({ queryKey: ["courier-tour"] }), [queryClient]);
  useWorkshopSignal(refresh, "tours:changed");
  const answered = useCallback((action: CourierAction, stop?: CourierStop) => {
    if (stop) {
      queryClient.setQueryData<TourData>(["courier-tour", userId], (data) => {
        if (!data) return data;
        // Un envoi répété est peut-être déjà compté : ne pas l'ajouter deux fois
        const counted = data.stops.some((item) => item.id === stop.id && item.status === "DELIVERED");
        const added = counted ? 0 : Math.round((action.collected ?? 0) * 100);
        return {
          ...data,
          cashHeld: (Math.round(data.cashHeld * 100) + added) / 100,
          stops: data.stops.map((item) => (item.id === stop.id ? stop : item)),
        };
      });
    }
    refresh();
  }, [queryClient, userId, refresh]);
  const queue = useCourierQueue(userId, answered);
  const [chosen, setChosen] = useState<string>();
  const [form, setForm] = useState<{ stop: string; kind: "deliver" | "fail" }>();

  const stops = (tour.data?.stops ?? [])
    .map((stop) => withPending(stop, queue.queue))
    .filter((stop) => !(stop.cancelled && queue.seen.includes(stop.id)));
  // La livraison en cours est ouverte ; à défaut, la prochaine
  const current = stops.find((stop) => isOpen(stop) && stop.status === "OUT") ?? stops.find(isOpen);
  const opened = stops.find((stop) => stop.id === (form?.stop ?? chosen) && isOpen(stop))?.id ?? current?.id;
  // L'argent reçu et pas encore envoyé est aussi dans la poche du livreur
  const pendingCash = queue.queue.reduce((sum, action) => sum + Math.round((action.collected ?? 0) * 100), 0);
  const held = (Math.round((tour.data?.cashHeld ?? 0) * 100) + pendingCash) / 100;

  function act(stop: ShownStop, action: Omit<NewCourierAction, "deliveryId" | "reference">) {
    queue.push({ ...action, deliveryId: stop.id, reference: referenceOf(stop) });
    setForm(undefined);
    setChosen(undefined);
  }

  return (
    <>
      <Header title="Ma tournée" />
      <main className="mx-auto max-w-xl space-y-4 p-4">
        {queue.offline && <p role="status" className="rounded-lg bg-muted p-3 font-semibold">Hors ligne</p>}
        {queue.queue.length > 0 && (
          <p role="status" className="rounded-lg border p-3 text-sm">
            En attente d’envoi : {queue.queue.map((action) => `${describeAction(action)}, ${time.format(new Date(action.at))}`).join(" ; ")}.
          </p>
        )}
        {queue.refusals.map((refusal) => (
          <div key={refusal.id} role="alert" className="space-y-2 rounded-lg bg-error-container p-3 text-on-error-container">
            <p>{refusal.message}</p>
            <Button type="button" variant="outline" className="min-h-11 rounded-full" onClick={() => queue.dismissRefusal(refusal.id)}>
              J’ai vu
            </Button>
          </div>
        ))}

        {tour.isPending && <p role="status">Chargement…</p>}
        {tour.isError && (
          <div role="alert" className="space-y-2">
            <p>{tour.data ? "La tournée n’a pas pu être actualisée." : "Impossible de charger votre tournée."}</p>
            <Button type="button" className="min-h-11 rounded-full" onClick={() => tour.refetch()}>Réessayer</Button>
          </div>
        )}
        {tour.data && !tour.isError && !stops.length && <p>Aucune livraison pour aujourd’hui.</p>}

        {stops.map((stop, index) => {
          const day = `${heading.format(new Date(`${stop.date}T12:00:00Z`))} · ${slotLabel(stop)}`;
          const previous = stops[index - 1];
          const startsGroup = !previous || previous.date !== stop.date || previous.slotStart !== stop.slotStart;
          const rank = stops.slice(0, index + 1).filter((item) => item.date === stop.date && item.slotStart === stop.slotStart).length;
          const badge = stop.cancelled ? "Annulée"
            : stop.status === "OUT" ? "En route"
            : stop.status === "DELIVERED" ? "Livrée"
            : stop.status === "FAILED" ? "Absent" : null;
          return (
            <div key={stop.id} className="space-y-2">
              {startsGroup && <h2 className="font-heading text-lg text-primary first-letter:uppercase">{day}</h2>}
              <article aria-label={`Arrêt ${referenceOf(stop)}`} className="space-y-2 rounded-xl border bg-card p-4 text-sm">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <h3 className="font-heading text-lg text-primary">
                    {rank} · {SHOP_LABELS[stop.shop]} · n° {referenceOf(stop)}
                  </h3>
                  {badge && <span className="rounded-full bg-muted px-2 py-0.5 font-semibold">{badge}</span>}
                </div>
                {stop.cancelled && (
                  <>
                    <p role="alert" className="font-semibold text-destructive">
                      Annulée : ne la remettez pas. Rapportez le bouquet à la boutique.
                    </p>
                    <Button type="button" variant="outline" className="min-h-11 rounded-full" onClick={() => queue.dismissCancelled(stop.id)}>
                      J’ai vu
                    </Button>
                  </>
                )}
                {!stop.cancelled && stop.status === "DELIVERED" && (
                  <p>
                    Remis à {stop.deliveredTo ?? stop.name}{stop.closedAt && ` à ${time.format(new Date(stop.closedAt))}`}
                    {stop.collected > 0 && ` · ${formatPrice(stop.collected)} reçus`}
                  </p>
                )}
                {!stop.cancelled && stop.status === "FAILED" && (
                  <p>{reasonLabel(stop.failureReason)} · signalé à la boutique</p>
                )}
                {isOpen(stop) && (stop.id === opened ? (
                  <StopDetails stop={stop} form={form?.stop === stop.id ? form.kind : null}
                    onForm={(kind) => setForm(kind ? { stop: stop.id, kind } : undefined)}
                    onAction={(action) => act(stop, action)} />
                ) : (
                  <button type="button" className="min-h-11 w-full text-left" onClick={() => { setChosen(stop.id); setForm(undefined); }}>
                    Pour {stop.name} · {stop.bouquets} bouquet{stop.bouquets > 1 ? "s" : ""}
                    {stop.amountDue === 0 && !stop.blocked && " · déjà payé"}
                    <span className="block text-primary underline">Voir l’arrêt</span>
                  </button>
                ))}
              </article>
            </div>
          );
        })}

        {tour.data && stops.length > 0 && !stops.some(isOpen) && <p className="font-semibold">Tournée terminée</p>}
        {held > 0 && (
          <p className="rounded-xl border bg-card p-4">
            <span className="block text-xs font-semibold uppercase">À remettre à la boutique</span>
            <span className="text-2xl font-bold tabular-nums">{formatPrice(held)}</span>
          </p>
        )}
      </main>
    </>
  );
}

export function CourierTour() {
  const { data: user } = useCurrentUser();
  // La file est propre au compte : rien ne s'affiche avant de savoir lequel
  return user ? <Tour key={user.id} userId={user.id} /> : null;
}
