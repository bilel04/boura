"use client";

import { AmountBox } from "@/components/shared/AmountBox";
import { FieldError } from "@/components/shared/FieldError";
import { Header } from "@/components/shared/Header/Header";
import { Notice } from "@/components/shared/Notice";
import { FormSheet } from "@/components/shared/FormSheet";
import { SHOP_LABELS } from "@/components/shared/ShopSelect";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { describeAction, useCourierQueue, type CourierAction, type NewCourierAction } from "@/hooks/useCourierQueue";
import { useWorkshopSignal } from "@/hooks/useWorkshopSignal";
import { formatHour, formatHours, formatPrice } from "@/lib/format";
import { useCurrentUser } from "@/lib/session";
import { courierService } from "@/services/tours";
import type { CourierStop, CourierTour as TourData, FailureReason } from "@/types";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { Check, Clock, Navigation, Phone, Store, Truck, WifiOff, X } from "lucide-react";
import { Fragment, useCallback, useRef, useState, type FormEvent, type RefObject } from "react";
import { cn } from "@/lib/utils";

const field = "min-h-11 w-full rounded-lg border border-input bg-card px-3 py-2 text-base";
// Des cibles de 56 px : le livreur touche l'écran dehors, en marchant
const big = "h-14 w-full text-base";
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
  !stop.slotStart ? "Heure libre"
  : stop.slotEnd ? formatHours(stop.slotStart, stop.slotEnd) : formatHour(stop.slotStart);
const groupLabel = (stop: CourierStop) =>
  `${heading.format(new Date(`${stop.date}T12:00:00Z`))} · ${slotLabel(stop)}`;
const isOpen = (stop: CourierStop) =>
  !stop.cancelled && (stop.status === "ASSIGNED" || stop.status === "OUT");

type ShownStop = CourierStop & { waiting: boolean };
type FormKind = "deliver" | "fail";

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

interface SheetProps {
  readonly stop: CourierStop;
  /** Le bouton qui a ouvert la feuille : il retrouve le focus à la fermeture. */
  readonly triggerRef: RefObject<HTMLButtonElement | null>;
  readonly onClose: () => void;
}

const about = (stop: CourierStop) => `n° ${referenceOf(stop)} · pour ${stop.name}`;

function DeliverSheet({ stop, triggerRef, onClose, onSubmit }: SheetProps & {
  readonly onSubmit: (deliveredTo: string, collected: number) => void;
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
    <FormSheet title="Remise au destinataire" description={about(stop)} pending={false} keepOnOutside
      triggerRef={triggerRef} onClose={onClose} onSubmit={submit}
      footer={<Button type="submit" className={big}>Confirmer la remise</Button>}>
      <div className="grid gap-1.5">
        <label className="grid gap-1.5 text-base font-medium">
          Remis à
          <input className={field} value={deliveredTo} maxLength={100} autoComplete="off" autoFocus
            aria-invalid={tried && !named} aria-describedby={tried && !named ? "delivered-to-error" : undefined}
            onChange={(event) => setDeliveredTo(event.target.value)} />
        </label>
        {tried && !named && <FieldError id="delivered-to-error">Indiquez qui a reçu le bouquet</FieldError>}
      </div>
      {due > 0 && (
        <div className="space-y-2">
          <label className="flex min-h-14 items-center gap-3 rounded-xl bg-warning-soft p-3 text-base font-semibold text-warning-ink">
            <input type="checkbox" className="size-6 shrink-0 accent-primary" checked={received === due}
              onChange={(event) => setReceived(event.target.checked ? due : null)} />
            J’ai reçu {formatPrice(due)} en espèces
          </label>
          {received !== null && received !== due && (
            <FieldError>Le montant à encaisser a changé : vérifiez et cochez à nouveau.</FieldError>
          )}
          {tried && received === null && <FieldError>Cochez la somme reçue</FieldError>}
        </div>
      )}
    </FormSheet>
  );
}

function FailSheet({ stop, triggerRef, onClose, onSubmit }: SheetProps & {
  readonly onSubmit: (reason: FailureReason, note: string) => void;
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
    <FormSheet title="Non remis" description={about(stop)} pending={false} keepOnOutside
      triggerRef={triggerRef} onClose={onClose} onSubmit={submit}
      footer={<Button type="submit" className={big}>Signaler à la boutique</Button>}>
      <fieldset className="text-base">
        <legend className="font-semibold">Pourquoi ?</legend>
        {REASONS.map(([value, label]) => (
          <label key={value} className="mt-2 flex min-h-12 cursor-pointer items-center gap-3 rounded-xl border bg-card px-3 py-2 has-checked:border-primary has-checked:bg-rose-soft">
            <input type="radio" name="reason" className="size-5 shrink-0 accent-primary" checked={reason === value} onChange={() => setReason(value)} />
            {label}
          </label>
        ))}
      </fieldset>
      {tried && !reason && <FieldError>Choisissez une raison</FieldError>}
      <label className="grid gap-1.5 text-base font-medium">
        Précision
        <textarea className={field} maxLength={300} placeholder="Facultative" value={note} onChange={(event) => setNote(event.target.value)} />
      </label>
    </FormSheet>
  );
}

const amountNote = (stop: ShownStop) =>
  stop.amountDue > 0 ? `${formatPrice(stop.amountDue)} à encaisser` : stop.blocked ? "à voir avec la boutique" : "déjà payé";
const bouquetsLabel = (stop: CourierStop) => `${stop.bouquets} bouquet${stop.bouquets > 1 ? "s" : ""}`;
const sameGroup = (a: CourierStop, b: CourierStop) => a.date === b.date && a.slotStart === b.slotStart;

/** Rond, gros et rose : appeler ou s'orienter, d'un pouce. */
const contact = "h-14 flex-1 rounded-full bg-rose text-base text-primary hover:bg-rose/80";

/** L'arrêt à faire : où aller en grand, et les gestes sous le pouce. */
function CurrentStop({ stop, onForm, onDepart }: {
  readonly stop: ShownStop;
  readonly onForm: (kind: FormKind, trigger: HTMLButtonElement) => void;
  readonly onDepart: () => void;
}) {
  const map = [stop.address, stop.zone, "Djerba"].filter(Boolean).join(", ");
  return (
    <article aria-label={`Arrêt ${referenceOf(stop)}`} className="space-y-3">
      <div className="space-y-3 rounded-2xl border bg-card p-5">
        {stop.status === "OUT" && <Badge tone="teal" icon={Truck}>En route</Badge>}
        <h3 className="font-heading text-4xl font-semibold break-words text-primary">{stop.zone ?? "Zone non précisée"}</h3>
        <p className="flex items-center gap-2 text-lg font-semibold">
          <Clock aria-hidden className="size-5 shrink-0 text-mauve" />
          {stop.slotStart ? `Livraison prévue : ${slotLabel(stop)}` : "Livraison sans heure fixée"}
        </p>
        <p className="flex items-center gap-2">
          <Store aria-hidden className="size-5 shrink-0 text-mauve" />
          {stop.status === "OUT" ? "Retiré" : "À retirer"} à {SHOP_LABELS[stop.shop]}
        </p>
        <div>
          <p className="text-lg font-semibold break-words">{stop.address}</p>
          {stop.landmark && <p className="break-words text-muted-foreground">Repère : {stop.landmark}</p>}
        </div>
        <div className="space-y-3 border-t pt-3">
          <p>Pour {stop.name} · {bouquetsLabel(stop)}</p>
          {stop.amountDue > 0 ? (
            <p className="flex flex-wrap items-center justify-between gap-x-3 rounded-2xl bg-warning-soft px-4 py-3 text-warning-ink">
              <span className="font-semibold">À encaisser en espèces</span>
              <span className="text-2xl font-bold tabular-nums">{formatPrice(stop.amountDue)}</span>
            </p>
          ) : !stop.blocked && <Notice tone="teal" className="text-base">Déjà payé : rien à encaisser.</Notice>}
          <div className="flex gap-2">
            {stop.phone && (
              <Button asChild className={contact}>
                <a href={`tel:${stop.phone}`}><Phone aria-hidden />Appeler</a>
              </Button>
            )}
            <Button asChild className={contact}>
              <a href={`https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(map)}`} target="_blank" rel="noreferrer">
                <Navigation aria-hidden />Itinéraire
              </a>
            </Button>
          </div>
        </div>
      </div>
      {/* Sur téléphone, le geste reste en bas de l'écran */}
      <div className="space-y-2 max-md:fixed max-md:inset-x-0 max-md:bottom-0 max-md:z-10 max-md:border-t max-md:bg-card max-md:p-4 max-md:pb-[max(1rem,env(safe-area-inset-bottom))]">
        {stop.blocked && <Notice tone="red" className="text-base">{stop.blocked}</Notice>}
        {stop.status === "ASSIGNED" && (
          <>
            {!stop.ready && <p className="text-center text-muted-foreground">Le bouquet n’est pas encore prêt.</p>}
            <Button type="button" className={cn(big, "rounded-full")} disabled={!stop.ready || !!stop.blocked} onClick={onDepart}>Je pars</Button>
          </>
        )}
        {stop.status === "OUT" && (
          <div className="grid grid-cols-[1fr_2fr] gap-2">
            <Button type="button" variant="outline" className={cn(big, "rounded-full")} onClick={(event) => onForm("fail", event.currentTarget)}>Absent</Button>
            <Button type="button" className={cn(big, "rounded-full")} onClick={(event) => onForm("deliver", event.currentTarget)}>Remis à…</Button>
          </div>
        )}
      </div>
    </article>
  );
}

/** Le rang, la destination, l'heure prévue et ce qu'il y aura à encaisser. */
function StopSummary({ stop, rank }: { readonly stop: ShownStop; readonly rank: number }) {
  return (
    <>
      <span className="grid size-10 shrink-0 place-items-center rounded-full bg-rose font-bold text-primary">{rank}</span>
      <span className="min-w-0">
        <span className="flex flex-wrap items-center gap-x-2 font-semibold">
          <span className="break-words">{stop.zone ?? "Zone non précisée"}</span>
          {stop.status === "OUT" && <Badge tone="teal" icon={Truck} size="sm">En route</Badge>}
        </span>
        <span className="block text-sm break-words text-muted-foreground">
          {slotLabel(stop)} · retrait {SHOP_LABELS[stop.shop]} · {stop.name} · {amountNote(stop)}
        </span>
      </span>
    </>
  );
}

/** Un arrêt terminé : à qui, quand, et ce qui a été reçu. */
function ClosedStop({ stop }: { readonly stop: ShownStop }) {
  const delivered = stop.status === "DELIVERED";
  return (
    <article aria-label={`Arrêt ${referenceOf(stop)}`} className="rounded-2xl border bg-card p-4">
      <p className="flex flex-wrap items-center justify-between gap-2 font-semibold">
        <span className="break-words">{stop.name}</span>
        {!delivered ? <Badge tone="red" icon={X}>Absent</Badge>
          : stop.collected > 0 && <span className="tabular-nums">+ {formatPrice(stop.collected)}</span>}
      </p>
      <p className="text-sm break-words text-muted-foreground">
        {delivered
          ? `Remis à ${stop.deliveredTo ?? stop.name}${stop.closedAt ? ` à ${time.format(new Date(stop.closedAt))}` : ""}`
          : `${reasonLabel(stop.failureReason)} · signalé à la boutique`}
        {` · n° ${referenceOf(stop)}`}
      </p>
    </article>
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
  const [form, setForm] = useState<{ stop: string; kind: FormKind }>();
  const trigger = useRef<HTMLButtonElement>(null);

  const stops = (tour.data?.stops ?? [])
    .map((stop) => withPending(stop, queue.queue))
    .filter((stop) => !(stop.cancelled && queue.seen.includes(stop.id)));
  // La livraison en cours est ouverte ; à défaut, la prochaine
  const current = stops.find((stop) => isOpen(stop) && stop.status === "OUT") ?? stops.find(isOpen);
  const opened = stops.find((stop) => stop.id === (form?.stop ?? chosen) && isOpen(stop))?.id ?? current?.id;
  // L’en-tête annonce la livraison en cours si elle est d’aujourd’hui ; sinon il garde la date du jour
  const headerGroup = current && current.date === tour.data?.date ? groupLabel(current) : undefined;
  // La feuille suit l'arrêt : une mise à jour ne la ferme pas, une annulation si
  const filling = stops.find((stop) => stop.id === form?.stop && stop.status === "OUT" && !stop.cancelled);

  // L'argent reçu et pas encore envoyé est aussi dans la poche du livreur
  const pendingCash = queue.queue.reduce((sum, action) => sum + Math.round((action.collected ?? 0) * 100), 0);
  const held = (Math.round((tour.data?.cashHeld ?? 0) * 100) + pendingCash) / 100;

  function act(stop: ShownStop, action: Omit<NewCourierAction, "deliveryId" | "reference">) {
    queue.push({ ...action, deliveryId: stop.id, reference: referenceOf(stop) });
    setForm(undefined);
    setChosen(undefined);
  }

  const cancelled = stops.filter((stop) => stop.cancelled);
  const active = stops.filter((stop) => !stop.cancelled);
  const shown = active.find((stop) => stop.id === opened);
  const others = active.filter((stop) => isOpen(stop) && stop.id !== opened);
  const closed = active.filter((stop) => !isOpen(stop));
  const delivered = closed.filter((stop) => stop.status === "DELIVERED").length;
  const finished = !!tour.data && !stops.some(isOpen) && closed.length > 0;
  const tourStops = shown ? active.filter((stop) => sameGroup(stop, shown)) : [];
  const rankOf = (stop: ShownStop) => active.filter((item) => sameGroup(item, stop)).findIndex((item) => item.id === stop.id) + 1;
  const severalGroups = new Set(stops.map(groupLabel)).size > 1;
  // Chaque liste titre ses changements de créneau : un arrêt ne tombe jamais sous le titre d'un autre
  const groupTitles = (above?: CourierStop) => {
    let last = above && groupLabel(above);
    return (stop: CourierStop) => {
      const label = groupLabel(stop);
      if (label === last) return null;
      last = label;
      return label;
    };
  };
  // L’en-tête le dit déjà, tant qu’il n’y a qu’un créneau
  const heading2 = (label: string | null) => label && (
    <h2 className={cn("font-semibold first-letter:uppercase", !severalGroups && label === headerGroup && "sr-only")}>{label}</h2>
  );
  const currentTitle = groupTitles();
  // La suite prolonge le créneau de l'arrêt affiché au-dessus
  const nextTitle = groupTitles(shown);
  const closedTitle = groupTitles();

  return (
    <>
      <Header title="Ma tournée" subtitle={headerGroup} actions={queue.offline && (
        <span role="status"><Badge tone="ochre" icon={WifiOff}>Hors ligne</Badge></span>
      )} />
      <main className={cn("mx-auto max-w-xl space-y-4 p-4 text-base lg:max-w-5xl", shown && "max-md:pb-52")}>
        {queue.queue.length > 0 && (
          <Notice tone="ochre">
            En attente d’envoi : {queue.queue.map((action) => `${describeAction(action)}, ${time.format(new Date(action.at))}`).join(" ; ")}.
          </Notice>
        )}
        {queue.refusals.map((refusal) => (
          <Notice key={refusal.id} tone="red" className="flex-wrap text-base" action={
            <Button type="button" variant="neutral" onClick={() => queue.dismissRefusal(refusal.id)}>J’ai vu</Button>
          }>
            {refusal.message}
          </Notice>
        ))}

        {tour.isPending && <p role="status">Chargement…</p>}
        {tour.isError && (
          <div role="alert" className="space-y-2">
            <p>{tour.data ? "La tournée n’a pas pu être actualisée." : "Impossible de charger votre tournée."}</p>
            <Button type="button" onClick={() => tour.refetch()}>Réessayer</Button>
          </div>
        )}
        {tour.data && !tour.isError && !stops.length && <p>Aucune livraison pour aujourd’hui.</p>}

        {cancelled.map((stop) => (
          <article key={stop.id} aria-label={`Arrêt ${referenceOf(stop)}`} className="space-y-3 rounded-2xl border border-destructive bg-card p-4">
            <h3 className="font-bold">n° {referenceOf(stop)} · {stop.name}</h3>
            <Notice tone="red" className="text-base">Annulée : ne la remettez pas. Rapportez le bouquet à la boutique.</Notice>
            <Button type="button" variant="outline" className={big} onClick={() => queue.dismissCancelled(stop.id)}>J’ai vu</Button>
          </article>
        ))}

        {finished && (
          <section className="space-y-2 rounded-3xl bg-primary p-6 text-primary-foreground">
            <p className="flex items-center gap-3 font-semibold"><Check aria-hidden className="size-5" />Tournée terminée</p>
            {held > 0 && (
              <>
                <p>Espèces à remettre à la boutique</p>
                <p className="font-heading text-5xl tabular-nums">{formatPrice(held)}</p>
                <p className="text-sm">Encaissées et pas encore rendues</p>
              </>
            )}
            <p>
              {delivered} livraison{delivered > 1 ? "s" : ""} réussie{delivered > 1 ? "s" : ""} sur {closed.length}
            </p>
          </section>
        )}

        <div className={cn("space-y-4", shown && "lg:grid lg:grid-cols-[minmax(0,3fr)_minmax(0,2fr)] lg:items-start lg:gap-6 lg:space-y-0")}>
          {shown && (
            <div className="space-y-3">
              {heading2(currentTitle(shown))}
              <div className="space-y-2">
                <p className="flex items-baseline justify-between gap-2">
                  <span className="font-semibold">Arrêt {rankOf(shown)} sur {tourStops.length}</span>
                  <span className="text-muted-foreground tabular-nums">n° {referenceOf(shown)}</span>
                </p>
                <div aria-hidden className="flex gap-1.5">
                  {tourStops.map((stop) => (
                    <span key={stop.id} className={cn("h-1.5 flex-1 rounded-full", stop.id === shown.id || !isOpen(stop) ? "bg-primary" : "bg-rose")} />
                  ))}
                </div>
              </div>
              <CurrentStop key={shown.id} stop={shown}
                onForm={(kind, button) => { trigger.current = button; setForm({ stop: shown.id, kind }); }}
                onDepart={() => act(shown, { kind: "depart" })} />
            </div>
          )}

          <div className="space-y-3">
            {shown && (
              <section className={cn("space-y-2 lg:rounded-2xl lg:border lg:bg-card lg:p-4", !others.length && "max-lg:hidden")}>
                <p className="font-semibold text-mauve">
                  <span className="lg:hidden">Ensuite</span>
                  <span className="max-lg:hidden">Tournée</span>
                </p>
                <div className="flex items-center gap-3 py-1 max-lg:hidden">
                  <StopSummary stop={shown} rank={rankOf(shown)} />
                </div>
                {others.map((stop) => (
                  <Fragment key={stop.id}>
                    {heading2(nextTitle(stop))}
                    <article aria-label={`Arrêt ${referenceOf(stop)}`}>
                      <button type="button" className="flex min-h-14 w-full cursor-pointer items-center gap-3 rounded-xl py-1 text-left hover:bg-muted"
                        onClick={() => { setChosen(stop.id); setForm(undefined); }}>
                        <StopSummary stop={stop} rank={rankOf(stop)} />
                      </button>
                    </article>
                  </Fragment>
                ))}
              </section>
            )}
            {closed.length > 0 && (
              <section className="space-y-2">
                <p className="font-semibold text-mauve">Détail</p>
                {closed.map((stop) => (
                  <Fragment key={stop.id}>
                    {heading2(closedTitle(stop))}
                    <ClosedStop stop={stop} />
                  </Fragment>
                ))}
              </section>
            )}
          </div>
        </div>

        {!finished && held > 0 && <AmountBox tone="due" label="Espèces à remettre à la boutique" amount={formatPrice(held)}>
            Encaissées et pas encore rendues
          </AmountBox>}
      </main>

      {filling && form?.kind === "deliver" && (
        <DeliverSheet key={filling.id} stop={filling} triggerRef={trigger} onClose={() => setForm(undefined)}
          onSubmit={(deliveredTo, collected) => act(filling, { kind: "deliver", deliveredTo, collected })} />
      )}
      {filling && form?.kind === "fail" && (
        <FailSheet key={filling.id} stop={filling} triggerRef={trigger} onClose={() => setForm(undefined)}
          onSubmit={(reason, note) => act(filling, { kind: "fail", reason, note: note || undefined })} />
      )}
    </>
  );
}

export function CourierTour() {
  const { data: user } = useCurrentUser();
  // La file est propre au compte : rien ne s'affiche avant de savoir lequel
  return user ? <Tour key={user.id} userId={user.id} /> : null;
}
