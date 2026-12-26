"use client";

import { AmountBox } from "@/components/shared/AmountBox";
import { FieldError } from "@/components/shared/FieldError";
import { Header } from "@/components/shared/Header/Header";
import { Notice } from "@/components/shared/Notice";
import { FormSheet } from "@/components/shared/FormSheet";
import { SHOP_LABELS } from "@/components/shared/ShopSelect";
import { Badge, type Tone } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { describeAction, useCourierQueue, type CourierAction, type NewCourierAction } from "@/hooks/useCourierQueue";
import { useWorkshopSignal } from "@/hooks/useWorkshopSignal";
import { formatHour, formatHours, formatPrice } from "@/lib/format";
import { useCurrentUser } from "@/lib/session";
import { courierService } from "@/services/tours";
import type { CourierStop, CourierTour as TourData, FailureReason } from "@/types";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { Check, MapPin, Phone, Truck, WifiOff, X, type LucideIcon } from "lucide-react";
import { useCallback, useRef, useState, type FormEvent, type RefObject } from "react";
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

/** Le statut d'un arrêt ; rien tant qu'on n'est pas parti. */
function statusOf(stop: ShownStop): { tone: Tone; icon: LucideIcon; label: string } | null {
  if (stop.cancelled) return { tone: "red", icon: X, label: "Annulée" };
  if (stop.status === "OUT") return { tone: "mauve", icon: Truck, label: "En route" };
  if (stop.status === "DELIVERED") return { tone: "teal", icon: Check, label: "Livrée" };
  if (stop.status === "FAILED") return { tone: "red", icon: X, label: "Absent" };
  return null;
}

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

function StopDetails({ stop, onForm, onDepart }: {
  readonly stop: ShownStop;
  readonly onForm: (kind: FormKind, trigger: HTMLButtonElement) => void;
  readonly onDepart: () => void;
}) {
  const map = [stop.address, stop.zone, "Djerba"].filter(Boolean).join(", ");
  return (
    <div className="space-y-3">
      <p>
        Pour {stop.name} · {stop.bouquets} bouquet{stop.bouquets > 1 ? "s" : ""}
      </p>
      <div>
        <p className="text-lg font-semibold break-words">{stop.address}{stop.zone && `, ${stop.zone}`}</p>
        {stop.landmark && <p className="break-words">Repère : {stop.landmark}</p>}
      </div>
      <div className="flex gap-2">
        {stop.phone && (
          <Button asChild variant="outline" className="h-14 flex-1 text-base">
            <a href={`tel:${stop.phone}`}><Phone aria-hidden />Appeler</a>
          </Button>
        )}
        <Button asChild variant="outline" className="h-14 flex-1 text-base">
          <a href={`https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(map)}`} target="_blank" rel="noreferrer">
            <MapPin aria-hidden />Itinéraire
          </a>
        </Button>
      </div>
      {stop.amountDue > 0 ? (
        <AmountBox tone="due" label="À encaisser en espèces" amount={formatPrice(stop.amountDue)} />
      ) : !stop.blocked && <Notice tone="teal" className="text-base">Déjà payé : rien à encaisser.</Notice>}
      {stop.blocked && <Notice tone="red" className="text-base">{stop.blocked}</Notice>}
      {stop.status === "ASSIGNED" && (
        <>
          {!stop.ready && <p className="text-muted-foreground">Le bouquet n’est pas encore prêt.</p>}
          <Button type="button" className={big} disabled={!stop.ready || !!stop.blocked} onClick={onDepart}>Je pars</Button>
        </>
      )}
      {stop.status === "OUT" && (
        <div className="grid gap-2">
          <Button type="button" className={big} onClick={(event) => onForm("deliver", event.currentTarget)}>
            <Check aria-hidden />Remis à…
          </Button>
          <Button type="button" variant="outline" className={big} onClick={(event) => onForm("fail", event.currentTarget)}>Absent</Button>
        </div>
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

  return (
    <>
      <Header title="Ma tournée" subtitle={headerGroup} actions={queue.offline && (
        <span role="status"><Badge tone="ochre" icon={WifiOff}>Hors ligne</Badge></span>
      )} />
      <main className="mx-auto max-w-xl space-y-4 p-4 text-base">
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

        {stops.map((stop, index) => {
          const previous = stops[index - 1];
          const startsGroup = !previous || previous.date !== stop.date || previous.slotStart !== stop.slotStart;
          const rank = stops.slice(0, index + 1).filter((item) => item.date === stop.date && item.slotStart === stop.slotStart).length;
          const status = statusOf(stop);
          return (
            <div key={stop.id} className="space-y-2">
              {/* Le premier titre ne répète pas l’en-tête */}
              {startsGroup && <h2 className={cn("font-semibold first-letter:uppercase", index === 0 && groupLabel(stop) === headerGroup && "sr-only")}>{groupLabel(stop)}</h2>}
              <article aria-label={`Arrêt ${referenceOf(stop)}`}
                className={cn("space-y-3 rounded-2xl border bg-card p-4", stop.id === opened && "border-primary", stop.cancelled && "border-destructive")}>
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <h3 className="text-xl font-bold">{rank} · {SHOP_LABELS[stop.shop]}</h3>
                  <span className="flex items-center gap-2">
                    {status && <Badge tone={status.tone} icon={status.icon}>{status.label}</Badge>}
                    <span className="text-sm font-semibold text-muted-foreground tabular-nums">n° {referenceOf(stop)}</span>
                  </span>
                </div>
                {stop.cancelled && (
                  <>
                    <Notice tone="red" className="text-base">Annulée : ne la remettez pas. Rapportez le bouquet à la boutique.</Notice>
                    <Button type="button" variant="outline" className={big} onClick={() => queue.dismissCancelled(stop.id)}>J’ai vu</Button>
                  </>
                )}
                {!stop.cancelled && stop.status === "DELIVERED" && (
                  <p className="text-muted-foreground">
                    Remis à {stop.deliveredTo ?? stop.name}{stop.closedAt && ` à ${time.format(new Date(stop.closedAt))}`}
                    {stop.collected > 0 && ` · ${formatPrice(stop.collected)} reçus`}
                  </p>
                )}
                {!stop.cancelled && stop.status === "FAILED" && (
                  <p className="text-muted-foreground">{reasonLabel(stop.failureReason)} · signalé à la boutique</p>
                )}
                {isOpen(stop) && (stop.id === opened ? (
                  <StopDetails stop={stop}
                    onForm={(kind, button) => { trigger.current = button; setForm({ stop: stop.id, kind }); }}
                    onDepart={() => act(stop, { kind: "depart" })} />
                ) : (
                  <button type="button" className="min-h-11 w-full cursor-pointer text-left text-muted-foreground"
                    onClick={() => { setChosen(stop.id); setForm(undefined); }}>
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
        {held > 0 && <AmountBox tone="due" label="À remettre à la boutique" amount={formatPrice(held)} />}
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
