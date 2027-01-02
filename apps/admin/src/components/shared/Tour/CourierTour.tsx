"use client";

import { AmountBox } from "@/components/shared/AmountBox";
import { FieldError } from "@/components/shared/FieldError";
import { Header } from "@/components/shared/Header/Header";
import { Notice } from "@/components/shared/Notice";
import { FormSheet } from "@/components/shared/FormSheet";
import { SHOP_LABELS } from "@/components/shared/ShopSelect";
import { Badge, type Tone } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { useCourierQueue, type CourierAction, type NewCourierAction, type Refusal, type SyncReport } from "@/hooks/useCourierQueue";
import { useShopPhones } from "@/hooks/useShopPhones";
import { adviceFor, groupRefusals, type RefusalAdvice } from "@/lib/courier-refusal";
import { phoneHref } from "@/lib/shop-links";
import { useWorkshopSignal } from "@/hooks/useWorkshopSignal";
import { formatHour, formatHours, formatInstantHour, formatPrice } from "@/lib/format";
import { useCurrentUser } from "@/lib/session";
import { courierService } from "@/services/tours";
import type { CourierStop, CourierTour as TourData, FailureReason } from "@/types";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { Check, CircleCheck, CircleX, Clock, Navigation, Phone, Send, Smartphone, Store, Truck, Wifi, WifiOff, X, type LucideIcon } from "lucide-react";
import { Fragment, useCallback, useRef, useState, type FormEvent, type RefObject } from "react";
import { cn } from "@/lib/utils";

const field = "min-h-11 w-full rounded-lg border border-input bg-card px-3 py-2 text-base";
// Des cibles de 56 px : le livreur touche l'écran dehors, en marchant
const big = "h-14 w-full text-base";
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
type StopState = "refused" | "sending" | "waiting" | "saved" | "todo" | "out";

const STATES: Record<StopState, { label: string; tone: Tone; icon: LucideIcon }> = {
  refused: { label: "Refusée, à refaire", tone: "red", icon: CircleX },
  sending: { label: "Envoi en cours", tone: "blue", icon: Send },
  waiting: { label: "En attente d’envoi", tone: "ochre", icon: Smartphone },
  saved: { label: "Enregistrée", tone: "green", icon: CircleCheck },
  todo: { label: "À faire", tone: "neutral", icon: Clock },
  out: { label: "En route", tone: "teal", icon: Truck },
};

function StateBadge({ state }: { readonly state: StopState }) {
  const { label, tone, icon } = STATES[state];
  return <Badge tone={tone} icon={icon} size="sm">{label}</Badge>;
}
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

function DeliverSheet({ stop, triggerRef, onClose, onSubmit, offline, earlier }: SheetProps & {
  readonly offline: boolean;
  /** La remise refusée qu'on refait. */
  readonly earlier?: Refusal;
  readonly onSubmit: (deliveredTo: string, collected: number) => void;
}) {
  const [deliveredTo, setDeliveredTo] = useState(earlier?.deliveredTo ?? "");
  // La somme cochée, pas une simple case : si elle change, il faut recocher
  const [received, setReceived] = useState<number | null>(null);
  const [tried, setTried] = useState(false);
  const due = stop.amountDue;
  const confirmed = due === 0 || received === due;
  const named = deliveredTo.trim().length >= 2;
  const already = earlier?.collected ?? 0;
  const gap = Math.round(due * 100) - Math.round(already * 100);

  function submit(event: FormEvent) {
    event.preventDefault();
    setTried(true);
    if (named && confirmed) onSubmit(deliveredTo.trim(), due);
  }

  return (
    <FormSheet title="Remise au destinataire" description={about(stop)} pending={false} keepOnOutside
      triggerRef={triggerRef} onClose={onClose} onSubmit={submit}
      footer={<Button type="submit" className={big}>Confirmer la remise</Button>}>
      {offline && <p className="font-semibold text-warning-ink">Hors ligne : la remise sera gardée sur ce téléphone.</p>}
      {already > 0 && gap !== 0 && (
        <Notice tone="ochre" className="text-base">
          Vous aviez reçu {formatPrice(already)}. {gap > 0
            ? `Il reste ${formatPrice(gap / 100)} à demander.`
            : `Vous devez rendre ${formatPrice(-gap / 100)}.`}
        </Notice>
      )}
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
function CurrentStop({ stop, rank, total, state, onForm, onDepart }: {
  readonly stop: ShownStop;
  readonly rank: number;
  readonly total: number;
  readonly state: StopState;
  readonly onForm: (kind: FormKind, trigger: HTMLButtonElement) => void;
  readonly onDepart: () => void;
}) {
  const map = [stop.address, stop.zone, "Djerba"].filter(Boolean).join(", ");
  return (
    <article aria-label={`Arrêt ${referenceOf(stop)}`} className="space-y-3">
      <div className="space-y-3 rounded-2xl border bg-card p-5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <p className="font-semibold">Arrêt {rank} sur {total}</p>
          {state !== "todo" && <StateBadge state={state} />}
        </div>
        <h3 className="font-heading text-4xl font-semibold break-words text-primary">{stop.zone ?? "Zone non précisée"}</h3>
        <div>
          <p className="text-lg font-semibold break-words">{stop.address}</p>
          {stop.landmark && <p className="break-words text-muted-foreground">Repère : {stop.landmark}</p>}
        </div>
        <p className="flex items-center gap-2">
          <Clock aria-hidden className="size-5 shrink-0 text-mauve" />
          {stop.slotStart ? `Livraison prévue : ${slotLabel(stop)}` : "Livraison sans heure fixée"}
        </p>
        <p className="flex items-center gap-2">
          <Store aria-hidden className="size-5 shrink-0 text-mauve" />
          {stop.status === "OUT" ? "Retiré" : "À retirer"} à {SHOP_LABELS[stop.shop]} · n° {referenceOf(stop)}
        </p>
        <p>Pour {stop.name} · {bouquetsLabel(stop)}</p>
        {stop.amountDue > 0 ? (
          <p className="rounded-2xl bg-warning-soft px-4 py-3 text-warning-ink">
            <span className="block font-semibold">À encaisser en espèces</span>
            <span className="block text-2xl font-bold tabular-nums">{formatPrice(stop.amountDue)}</span>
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
            <Button type="button" className={cn(big, "rounded-full")} onClick={(event) => onForm("deliver", event.currentTarget)}>
              {state === "refused" ? "Refaire la remise" : "Remis à…"}
            </Button>
          </div>
        )}
      </div>
    </article>
  );
}

/** Un arrêt de la liste : son rang, son état, et ce qu'il faut en savoir. */
function StopRow({ stop, rank, state, onOpen }: {
  readonly stop: ShownStop;
  readonly rank: number;
  readonly state: StopState;
  readonly onOpen?: () => void;
}) {
  const closed = !isOpen(stop);
  const delivered = stop.status === "DELIVERED";
  const at = stop.closedAt ? ` à ${formatInstantHour(stop.closedAt)}` : "";
  const detail = !closed
    ? `${amountNote(stop)} · retrait ${SHOP_LABELS[stop.shop]}`
    : delivered
      ? `Remis à ${stop.deliveredTo ?? stop.name}${at}${stop.collected > 0 ? ` · ${formatPrice(stop.collected)} reçus` : ""}`
      : `${reasonLabel(stop.failureReason)} · ${stop.waiting ? "à signaler à" : "signalé à"} la boutique`;
  const title = [closed ? null : stop.zone, stop.name].filter(Boolean).join(" · ");
  return (
    <div className={cn("flex items-start gap-3 rounded-2xl border bg-card p-4", state === "refused" && "bg-error-container/30")}>
      <span className="grid size-10 shrink-0 place-items-center rounded-full bg-rose font-bold text-primary">
        {delivered ? <Check aria-hidden className="size-5" /> : rank}
      </span>
      <div className="min-w-0 flex-1 space-y-1">
        <p className="font-semibold break-words">{title}</p>
        <div className="flex flex-wrap gap-1.5">
          {closed && !delivered && <Badge tone="red" icon={X} size="sm">Absent</Badge>}
          <StateBadge state={state} />
        </div>
        <p className="text-sm break-words text-muted-foreground">n° {referenceOf(stop)} · {detail}</p>
        {onOpen && (
          <Button type="button" variant="outline" className="min-h-12 rounded-full px-5" onClick={onOpen}>Ouvrir cet arrêt</Button>
        )}
      </div>
    </div>
  );
}

function RefusalCard({ advice, phone, onSeen }: {
  readonly advice: RefusalAdvice;
  readonly phone: string | null | undefined;
  /** Absent tant que la remise est à refaire. */
  readonly onSeen?: () => void;
}) {
  return (
    <div role="alert" className="space-y-3 rounded-2xl border-2 border-destructive bg-card p-5">
      <h2 className="font-heading text-2xl text-destructive">{advice.title}</h2>
      <p>{advice.text}</p>
      {advice.steps.length > 0 && (
        <ol className="list-decimal space-y-1 pl-5">{advice.steps.map((step) => <li key={step}>{step}</li>)}</ol>
      )}
      {phone && (
        <Button asChild variant="outline" className={cn(big, "rounded-full")}>
          <a href={phoneHref(phone)}><Phone aria-hidden />Appeler la boutique</a>
        </Button>
      )}
      {onSeen && <Button type="button" variant="neutral" className={cn(big, "rounded-full")} onClick={onSeen}>J’ai vu</Button>}
    </div>
  );
}

const counted = (count: number, one: string, many: string) => (count ? `${count} ${count > 1 ? many : one}` : null);
const summaryOf = ({ delivered, failed, refused }: SyncReport) => [
  counted(delivered, "remise enregistrée", "remises enregistrées"),
  counted(failed, "absence signalée", "absences signalées"),
  counted(refused, "refusée", "refusées"),
].filter(Boolean).join(", ") || "Tout est enregistré";

function Tour({ userId }: { readonly userId: string }) {
  const queryClient = useQueryClient();
  const tour = useQuery({
    queryKey: ["courier-tour", userId],
    // L'heure de la demande : une réponse à une autre action ne vaut pas une relecture
    queryFn: async () => {
      const readAt = Date.now();
      return { ...await courierService.tour(), readAt };
    },
    staleTime: 0,
    // Le filet quand le temps réel se tait ; c'est aussi ce qui fait changer de jour
    refetchInterval: 30_000,
  });
  const refresh = useCallback(() => void queryClient.invalidateQueries({ queryKey: ["courier-tour"] }), [queryClient]);
  useWorkshopSignal(refresh, "tours:changed");
  const answered = useCallback((action: CourierAction, stop?: CourierStop) => {
    if (stop) {
      queryClient.setQueryData<TourData & { readAt: number }>(["courier-tour", userId], (data) => {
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
  const phones = useShopPhones();
  const [chosen, setChosen] = useState<string>();
  const [form, setForm] = useState<{ stop: string; kind: FormKind }>();
  const trigger = useRef<HTMLButtonElement>(null);

  const stops = (tour.data?.stops ?? [])
    .map((stop) => withPending(stop, queue.queue))
    .filter((stop) => !(stop.cancelled && queue.seen.includes(stop.id)));
  // La livraison en cours est ouverte ; à défaut, la prochaine
  const current = stops.find((stop) => isOpen(stop) && stop.status === "OUT") ?? stops.find(isOpen);
  const opened = stops.find((stop) => stop.id === (form?.stop ?? chosen) && isOpen(stop))?.id ?? current?.id;
  // Ce qu'il faut encore régler, arrêt par arrêt
  const refusals = groupRefusals(queue.refusals).map(({ main, ids }) => ({
    main, ids, advice: adviceFor(main, tour.data?.stops.find((stop) => stop.id === main.deliveryId)),
  }));
  const redoOf = (id: string) => refusals.find((item) => item.advice.redo && item.main.deliveryId === id);
  const stateOf = (stop: ShownStop): StopState => {
    const pending = queue.queue.filter((action) => action.deliveryId === stop.id);
    // Hors ligne, un essai ne se dit pas « en cours » : rien ne passe
    if (pending.length) {
      return !queue.offline && pending.some((action) => action.actionId === queue.sendingId) ? "sending" : "waiting";
    }
    if (!isOpen(stop)) return "saved";
    if (redoOf(stop.id)) return "refused";
    return stop.status === "OUT" ? "out" : "todo";
  };
  const aside = refusals.reduce((sum, item) => sum + item.advice.aside, 0) / 100;
  // L’en-tête annonce la livraison en cours si elle est d’aujourd’hui ; sinon il garde la date du jour
  const headerGroup = current && current.date === tour.data?.date ? groupLabel(current) : undefined;
  // La feuille suit l'arrêt : une mise à jour ne la ferme pas, une annulation si
  const filling = stops.find((stop) => stop.id === form?.stop && stop.status === "OUT" && !stop.cancelled);

  // L'argent reçu et pas encore envoyé est aussi dans la poche du livreur
  // Une réponse perdue laisse l'action en attente alors que la boutique l'a déjà comptée
  const pendingCash = queue.queue
    .filter((action) => tour.data?.stops.find((stop) => stop.id === action.deliveryId)?.status !== "DELIVERED")
    .reduce((sum, action) => sum + Math.round((action.collected ?? 0) * 100), 0);
  const held = (Math.round((tour.data?.cashHeld ?? 0) * 100) + pendingCash) / 100;

  function act(stop: ShownStop, action: Omit<NewCourierAction, "deliveryId" | "reference">) {
    // Refait ou déclaré absent : le refus précédent n'a plus à rester à l'écran.
    // Absent ne rend pas l'argent : un refus qui en porte reste jusqu'à « J'ai vu »
    if (action.kind !== "depart") {
      queue.dismissRefusals(queue.refusals
        .filter((item) => item.deliveryId === stop.id && (action.kind === "deliver" || !item.collected))
        .map((item) => item.id));
    }
    queue.push({ ...action, deliveryId: stop.id, reference: referenceOf(stop) });
    setForm(undefined);
    setChosen(undefined);
  }

  const cancelled = stops.filter((stop) => stop.cancelled);
  const active = stops.filter((stop) => !stop.cancelled);
  const shown = active.find((stop) => stop.id === opened);
  const closed = active.filter((stop) => !isOpen(stop));
  const delivered = closed.filter((stop) => stop.status === "DELIVERED").length;
  const finished = !!tour.data && !stops.some(isOpen) && closed.length > 0;
  const tourStops = shown ? active.filter((stop) => sameGroup(stop, shown)) : [];
  const rankOf = (stop: ShownStop) => active.filter((item) => sameGroup(item, stop)).findIndex((item) => item.id === stop.id) + 1;
  const severalGroups = new Set(stops.map(groupLabel)).size > 1;
  // La liste titre ses changements de créneau : un arrêt ne tombe jamais sous le titre d'un autre
  const groups = [...new Set(active.map(groupLabel))];
  const groupTitle = (label: string) => severalGroups && <h3 className="font-semibold first-letter:uppercase">{label}</h3>;
  const shop = shown?.shop ?? active[0]?.shop;
  const cashNote = [
    pendingCash > 0 ? `dont ${formatPrice(pendingCash / 100)} en attente d’envoi` : null,
    aside > 0 ? `${formatPrice(aside)} gardés à part, pas encore comptés` : null,
  ].filter(Boolean).join(" · ") || "Encaissées et pas encore rendues";

  return (
    <>
      <Header title="Ma tournée" subtitle={headerGroup} />
      <main className={cn("mx-auto max-w-xl space-y-4 p-4 text-base lg:max-w-5xl", shown && "max-md:pb-52")}>
        <div className="flex flex-wrap gap-2 empty:hidden">
          <span role="status" className="empty:hidden">
            {queue.offline
              ? <Badge tone="ochre" icon={WifiOff}>Hors ligne</Badge>
              : queue.report && <Badge tone="teal" icon={Wifi}>En ligne · {formatInstantHour(queue.report.at)}</Badge>}
          </span>
          {shop && <Badge tone="mauve" icon={Store}>Départ {SHOP_LABELS[shop]}</Badge>}
        </div>
        {queue.queue.length > 0 && (
          <Notice tone="ochre" icon={Smartphone} className="text-base">
            <p className="font-bold">
              {queue.queue.length > 1 ? `${queue.queue.length} actions gardées` : "1 action gardée"} sur ce téléphone
            </p>
            <p>Envoi automatique au retour du réseau. Rien à refaire.</p>
          </Notice>
        )}
        <p role="status" className="font-bold empty:hidden">
          {!queue.queue.length && queue.report ? `${summaryOf(queue.report)}.` : ""}
        </p>
        {refusals.map(({ main, ids, advice }) => (
          <RefusalCard key={main.id} advice={advice} phone={phones[tour.data?.stops.find((stop) => stop.id === main.deliveryId)?.shop ?? shop ?? "MIDOUN"]}
            // Avec de l'argent en poche, on n'acquitte qu'après avoir relu la tournée
            onSeen={advice.redo || (advice.aside > 0 && (!tour.data || tour.data.readAt < (main.at ?? 0)))
              ? undefined : () => queue.dismissRefusals(ids)} />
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
            {(held > 0 || aside > 0) && (
              <>
                <p>Espèces à remettre à la boutique</p>
                <p className="font-heading text-5xl tabular-nums">{formatPrice(held)}</p>
                <p className="text-sm">{cashNote}</p>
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
              {/* L’en-tête le dit déjà, tant qu’il n’y a qu’un créneau */}
              <h2 className={cn("font-semibold first-letter:uppercase", !severalGroups && groupLabel(shown) === headerGroup && "sr-only")}>
                {groupLabel(shown)}
              </h2>
              <CurrentStop key={shown.id} stop={shown} rank={rankOf(shown)} total={tourStops.length} state={stateOf(shown)}
                onForm={(kind, button) => { trigger.current = button; setForm({ stop: shown.id, kind }); }}
                onDepart={() => act(shown, { kind: "depart" })} />
            </div>
          )}

          <div className="space-y-4">
            {!finished && (held > 0 || aside > 0) && (
              <AmountBox tone="due" label="Espèces à remettre à la boutique" amount={formatPrice(held)}>{cashNote}</AmountBox>
            )}
            {active.length > 0 && (
              <section aria-label="Tous les arrêts" className="space-y-2">
                <h2 className="font-heading text-lg text-primary">Tous les arrêts</h2>
                {groups.map((label) => (
                  <Fragment key={label}>
                    {groupTitle(label)}
                    <ul className="space-y-2">
                      {active.filter((stop) => groupLabel(stop) === label).map((stop) => {
                        const row = (
                          <StopRow stop={stop} rank={rankOf(stop)} state={stateOf(stop)}
                            onOpen={isOpen(stop) && stop.id !== opened ? () => {
                              setChosen(stop.id);
                              setForm(undefined);
                              window.scrollTo?.({ top: 0 });
                            } : undefined} />
                        );
                        // L'arrêt affiché au-dessus porte déjà son nom d'article
                        return (
                          <li key={stop.id}>
                            {stop.id === opened ? row : <article aria-label={`Arrêt ${referenceOf(stop)}`}>{row}</article>}
                          </li>
                        );
                      })}
                    </ul>
                  </Fragment>
                ))}
              </section>
            )}
          </div>
        </div>
      </main>

      {filling && form?.kind === "deliver" && (
        <DeliverSheet key={filling.id} stop={filling} triggerRef={trigger} onClose={() => setForm(undefined)}
          offline={queue.offline} earlier={redoOf(filling.id)?.main}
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
