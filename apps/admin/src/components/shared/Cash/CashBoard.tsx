"use client";

import { FieldError } from "@/components/shared/FieldError";
import { Header } from "@/components/shared/Header/Header";
import { EmptyState, ListSkeleton, ListError } from "@/components/shared/LoadState";
import { Notice } from "@/components/shared/Notice";
import { chipClass } from "@/components/shared/Segmented";
import { SHOP_LABELS, ShopSelect } from "@/components/shared/ShopSelect";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogTitle } from "@/components/ui/dialog";
import { useCashShop } from "@/hooks/useCashShop";
import { useNow } from "@/hooks/useNow";
import { amountOf, isAmount, tooPrecise } from "@/lib/amount";
import { ApiError } from "@/lib/api/axios";
import { formatInstantHour, formatPrice } from "@/lib/format";
import { cn } from "@/lib/utils";
import { dashboardKeys, orderKeys, useDailyPayments } from "@/queries/orders";
import { handoversService } from "@/services/tours";
import type { CourierCash, DailyPaymentsSummary, Shop } from "@/types";
import type { Schemas } from "@boura/api-types";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { ArrowDown, ArrowUp, Banknote, CircleCheck, Equal, RefreshCw, WifiOff } from "lucide-react";
import Link from "next/link";
import { useRef, useState, type FormEvent } from "react";
import { toast } from "sonner";

const field = "min-h-11 w-full rounded-lg border border-input bg-card px-3 py-2";
const shopDay = new Intl.DateTimeFormat("en-CA", { timeZone: "Africa/Tunis" });
const pendingKey = ["cash-handovers"] as const;
const CASH = ["CASH", "WESTERN_UNION", "MONEYGRAM", "MANDAT_POSTE"];

const reference = (orderNumber: string) => orderNumber.split("-").at(-1);
const recordedBy = (name?: string | null) => (name ? `Saisi par ${name} · ` : "");
const signed = (cents: number) => `${cents > 0 ? "+ " : "− "}${formatPrice(Math.abs(cents) / 100)}`;

/** Le montant saisi en centimes ; rien tant qu'il n'est pas lisible. */
const toCents = (value: string) =>
  isAmount(value) && amountOf(value) < 10_000_000 ? Math.round(amountOf(value) * 100) : null;

/** Sans réponse de l'API, on ne sait pas si la réception est passée. */
const unanswered = (error: unknown) => !(error instanceof ApiError) || error.statusCode >= 500 || !error.statusCode;

export interface Receipt {
  counted: number;
  gap: number;
}

/** Attendu, compté et écart ensemble : le signe, la flèche et le mot le disent sans la couleur. */
function Comparison({ expected, amount }: { readonly expected: number; readonly amount: number | null }) {
  const gap = amount === null ? null : amount - expected;
  const [Icon, label] = gap === null ? [Equal, "Différence"]
    : gap < 0 ? [ArrowDown, "Manque"] : gap > 0 ? [ArrowUp, "Excédent"] : [CircleCheck, "Aucun écart"];
  const cell = "flex items-baseline justify-between gap-2 px-3 py-2 @md:block";
  const value = "text-lg font-bold whitespace-nowrap tabular-nums";
  return (
    <div className="@container">
      <dl aria-label="Comparaison" className="grid divide-y overflow-hidden rounded-xl border @md:grid-cols-3 @md:divide-x @md:divide-y-0">
        <div className={cell}>
          <dt className="font-semibold">Attendu</dt>
          <dd className={value}>{formatPrice(expected / 100)}</dd>
        </div>
        <div className={cell}>
          <dt className="font-semibold">Compté</dt>
          <dd className={value}>{amount === null ? "…" : formatPrice(amount / 100)}</dd>
        </div>
        <div className={cn(cell, gap === null ? "bg-muted text-muted-foreground"
          : gap ? "bg-error-container text-on-error-container" : "bg-teal-soft text-teal-ink")}>
          <dt className="flex items-center gap-1 font-semibold"><Icon aria-hidden className="size-4" />{label}</dt>
          <dd className={value}>{gap === null ? "…" : gap ? signed(gap) : formatPrice(0)}</dd>
        </div>
      </dl>
      <p aria-live="polite" className={cn("mt-2 font-semibold text-destructive empty:hidden", !gap && "sr-only")}>
        {gap === null ? ""
          : gap < 0 ? `Il manque ${formatPrice(-gap / 100)} par rapport à l’attendu.`
          : gap > 0 ? `Il y a ${formatPrice(gap / 100)} de plus que l’attendu.` : "Le compte est juste."}
      </p>
    </div>
  );
}

interface Entry {
  value: string;
  /** Le total et les encaissements au moment de la saisie : s'ils bougent, il faut recompter. */
  total: number;
  ids: string[];
}

function HandoverForm({ cash, shop, onHold, onReceived }: {
  readonly cash: CourierCash;
  readonly shop: Shop;
  /** Gardée à l'écran tant que l'API n'a pas répondu. */
  readonly onHold: (cash: CourierCash | null) => void;
  readonly onReceived: (receipt: Receipt) => void;
}) {
  const queryClient = useQueryClient();
  const expected = Math.round(cash.total * 100);
  const ids = cash.payments.map((payment) => payment.id);
  const [entry, setEntry] = useState<Entry>({ value: "", total: expected, ids });
  const [note, setNote] = useState("");
  const [tried, setTried] = useState(false);
  const [confirming, setConfirming] = useState(false);
  const request = useRef<{ content: string; id: string }>(undefined);

  const stale = !!entry.value && (entry.total !== expected || entry.ids.join() !== ids.join());
  const counted = stale ? "" : entry.value;
  const amount = toCents(counted);
  const gap = amount === null ? 0 : amount - expected;
  const countedError = tooPrecise(counted) ?? (tried && !stale && amount === null ? "Saisissez le montant compté" : undefined);
  const fresh = new Set(stale ? ids.filter((id) => !entry.ids.includes(id)) : []);
  // La question posée portait sur un autre total : elle ne revient pas d'elle-même
  if (stale && confirming) setConfirming(false);

  const refresh = () => {
    void queryClient.invalidateQueries({ queryKey: pendingKey });
    void queryClient.invalidateQueries({ queryKey: dashboardKeys.all });
    void queryClient.invalidateQueries({ queryKey: orderKeys.all });
  };
  const save = useMutation({
    mutationFn: (dto: Schemas["CreateHandoverDto"]) => handoversService.create(dto),
    // Rien ne part tout seul au retour du réseau : c'est la personne qui renvoie
    networkMode: "always",
    onSuccess: (_, dto) => {
      // La réception suivante en est une autre, même à montant égal
      request.current = undefined;
      toast.success(`Espèces de ${cash.courierName} reçues`);
      onReceived({ counted: dto.countedAmount, gap: Math.round((dto.countedAmount - dto.expectedAmount) * 100) });
      setEntry({ value: "", total: expected, ids });
      setNote("");
      setTried(false);
      setConfirming(false);
      onHold(null);
      refresh();
    },
    // Dans les options : le refus est dit même si la carte a disparu entre-temps
    onError: (error) => {
      if (unanswered(error)) return;
      toast.error(error.message);
      setConfirming(false);
      onHold(null);
      refresh();
    },
  });
  const lost = save.isError && unanswered(save.error);

  function submit(event: FormEvent) {
    event.preventDefault();
    setTried(true);
    if (amount !== null && (gap === 0 || note.trim())) {
      save.reset();
      setConfirming(true);
    }
  }

  function confirm() {
    if (amount === null) return;
    const dto = {
      courierId: cash.courierId, shop, expectedAmount: expected / 100, countedAmount: amount / 100,
      note: gap === 0 ? undefined : note.trim(),
    };
    // La même saisie renvoyée après une panne n'enregistre qu'une réception
    // Les encaissements soldés font partie de la saisie : d'autres sommes, un autre envoi
    const content = JSON.stringify([dto, ids]);
    if (request.current?.content !== content) request.current = { content, id: crypto.randomUUID() };
    onHold(cash);
    save.mutate({ ...dto, requestId: request.current.id });
  }

  function back() {
    setConfirming(false);
    onHold(null);
    if (lost) refresh();
    save.reset();
  }

  return (
    <article aria-label={`Espèces de ${cash.courierName}`} className="space-y-3 rounded-xl border bg-card p-4 text-sm">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 className="font-heading text-xl text-primary">{cash.courierName}</h2>
        <Badge tone="ochre" icon={Banknote} size="sm">Chez le livreur</Badge>
      </div>
      {stale && (
        <Notice tone="ochre" icon={RefreshCw} role="alert">
          <p className="font-bold">Le total a changé : recomptez</p>
          <p>
            Le total est passé de {formatPrice(entry.total / 100)} à {formatPrice(cash.total)}.
            {toCents(entry.value) !== null && ` Vous aviez compté ${formatPrice(toCents(entry.value)! / 100)}.`} Recomptez toutes les espèces.
          </p>
        </Notice>
      )}
      <ul aria-label="Chez le livreur" className="divide-y">
        {cash.payments.map((payment) => (
          <li key={payment.id} className="flex items-center justify-between gap-3">
            <span className="flex flex-wrap items-center gap-x-1">
              <Link href={`/orders/${payment.orderId}`} className="flex min-h-11 items-center underline">
                n° {reference(payment.orderNumber)} · {formatInstantHour(payment.paidAt)}
              </Link>
              {fresh.has(payment.id) && <span className="font-bold text-warning-ink">· nouveau</span>}
            </span>
            <span className="font-semibold whitespace-nowrap tabular-nums">{formatPrice(payment.amount)}</span>
          </li>
        ))}
      </ul>
      <form onSubmit={submit} noValidate className="grid gap-3">
        <div className="grid gap-1.5">
          <label className="grid gap-1.5 font-medium">
            Montant compté (TND)
            <input className={field} inputMode="decimal" value={counted} aria-invalid={!!countedError}
              aria-describedby={`${cash.courierId}-counted-${countedError ? "error" : "help"}`}
              onChange={(event) => { setEntry({ value: event.target.value, total: expected, ids }); save.reset(); }} />
          </label>
          {countedError
            ? <FieldError id={`${cash.courierId}-counted-error`}>{countedError}</FieldError>
            : <p id={`${cash.courierId}-counted-help`} className="text-muted-foreground">Saisissez 99,50 pour 99,500 TND.</p>}
        </div>
        <Comparison expected={expected} amount={amount} />
        {gap !== 0 && (
          <div className="grid gap-1.5">
            <label className="grid gap-1.5 font-medium">
              Note sur l’écart
              <textarea className={field} maxLength={300} value={note} aria-invalid={tried && !note.trim()}
                aria-describedby={tried && !note.trim() ? `${cash.courierId}-note-error` : undefined}
                onChange={(event) => setNote(event.target.value)} />
            </label>
            {tried && !note.trim() && <FieldError id={`${cash.courierId}-note-error`}>Expliquez l’écart</FieldError>}
          </div>
        )}
        {save.isError && !lost && !stale && (
          <div role="alert" className="space-y-2 text-destructive">
            <p>{save.error.message}</p>
            <Button type="button" variant="outline" className="min-h-11 rounded-full" onClick={() => { save.reset(); refresh(); }}>
              Actualiser
            </Button>
          </div>
        )}
        <Button type="submit" className="h-auto min-h-11 rounded-full py-2 whitespace-normal" disabled={save.isPending}>Confirmer la réception des espèces</Button>
      </form>
      <Dialog open={confirming && !stale} onOpenChange={(open) => { if (!open && !save.isPending) back(); }}>
        <DialogContent showCloseButton={false} className="bg-herbier-canvas p-5">
          <DialogTitle className="font-heading text-xl text-primary">Confirmer la réception ?</DialogTitle>
          <DialogDescription>
            {cash.courierName} vous remet {formatPrice((amount ?? 0) / 100)} sur {formatPrice(cash.total)} attendus,
            dans la caisse de {SHOP_LABELS[shop]}.
          </DialogDescription>
          {gap !== 0 && <p className="font-bold text-destructive">{gap < 0 ? "Manque" : "Excédent"} : {formatPrice(Math.abs(gap) / 100)}</p>}
          <p>Cette réception ne pourra plus être modifiée.</p>
          {lost && (
            <Notice tone="ochre" icon={WifiOff} role="alert">
              <p className="font-bold">La réponse n’est pas arrivée</p>
              <p>Renvoyez sans crainte : une seule réception sera enregistrée.</p>
            </Notice>
          )}
          <div className="flex justify-end gap-2">
            <Button type="button" variant="neutral" className="min-h-11 rounded-full" disabled={save.isPending} onClick={back}>
              Retour
            </Button>
            <Button type="button" className="min-h-11 rounded-full" disabled={save.isPending} onClick={confirm}>
              {lost ? "Renvoyer" : "Confirmer"}
            </Button>
          </div>
        </DialogContent>
      </Dialog>
    </article>
  );
}

const VIEWS = [["till", "En caisse"], ["couriers", "Chez les livreurs"]] as const;

function Journal({ data }: { readonly data: DailyPaymentsSummary }) {
  const [view, setView] = useState<(typeof VIEWS)[number][0]>("till");
  const receipts = data.orders.flatMap((order) => order.paymentHistory.map((payment) => ({ order, payment })));
  const counter = [
    ...data.handovers.map((handover) => ({
      id: handover.id, at: handover.receivedAt, amount: handover.countedAmount,
      title: `Espèces reçues de ${handover.courierName}`,
      detail: `Reçu par ${handover.receivedByName} · ${SHOP_LABELS[handover.shop]}`
        + (handover.gap
        ? ` · ${handover.gap < 0 ? "manque" : "excédent"} de ${formatPrice(Math.abs(handover.gap))} : ${handover.note}`
        : " · compte juste"),
    })),
    ...receipts
      .filter(({ payment }) => !payment.courierName && CASH.includes(payment.paymentMethod))
      .map(({ order, payment }) => ({
        id: payment.id, at: payment.paidAt, amount: payment.amount,
        title: `Encaissement · n°\u00a0${reference(order.orderNumber)}`,
        detail: recordedBy(payment.recordedByName) + SHOP_LABELS[payment.shop],
      })),
    ...data.refunds.filter((refund) => !refund.voidedAt).map((refund) => ({
      id: refund.id, at: refund.refundedAt, amount: -refund.amount,
      title: `Remboursement · n°\u00a0${reference(refund.orderNumber)}`,
      detail: recordedBy(refund.recordedByName) + SHOP_LABELS[refund.shop],
    })),
  ];
  const carried = receipts
    .filter(({ payment }) => payment.courierName)
    .map(({ order, payment }) => ({
      id: payment.id, at: payment.paidAt, amount: payment.amount,
      title: `n°\u00a0${reference(order.orderNumber)} · espèces`,
      detail: `${payment.courierName}${payment.handedOver ? " · remis" : ""}`,
    }));

  const rows = (view === "till" ? counter : carried).sort((a, b) => Date.parse(b.at) - Date.parse(a.at));
  const title = VIEWS.find(([key]) => key === view)![1];

  return (
    <section aria-label="Journal du jour" className="space-y-2 rounded-xl border bg-card p-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 className="font-heading text-lg text-primary">Journal du jour</h2>
        <div role="group" aria-label="Argent suivi" className="flex flex-wrap gap-2">
          {VIEWS.map(([key, label]) => (
            <button key={key} type="button" className={chipClass} aria-pressed={view === key} onClick={() => setView(key)}>
              {label}
            </button>
          ))}
        </div>
      </div>
      {!rows.length ? <p className="text-sm text-muted-foreground">Rien aujourd’hui.</p> : (
        <ul aria-label={title} className="divide-y text-sm">
          {rows.map((row) => (
            <li key={row.id} className="flex items-start gap-3 py-2">
              <span className="w-14 shrink-0 pt-px text-muted-foreground tabular-nums">{formatInstantHour(row.at)}</span>
              <span className="min-w-0 flex-1">
                <span className="block break-words font-semibold">{row.title}</span>
                <span className="block break-words text-muted-foreground">{row.detail}</span>
              </span>
              <span className={cn("font-bold whitespace-nowrap tabular-nums", row.amount < 0 && "text-destructive")}>
                {row.amount < 0 ? signed(Math.round(row.amount * 100)) : formatPrice(row.amount)}
              </span>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}

function Total({ label, amount, highlight, children }: {
  readonly label: string;
  readonly amount?: number;
  readonly highlight?: boolean;
  readonly children: React.ReactNode;
}) {
  return (
    <div className={cn("min-w-0 rounded-xl border p-3 sm:p-4", highlight ? "bg-rose-soft" : "bg-card")}>
      <dt className="text-sm font-semibold text-mauve">{label}</dt>
      <dd className="font-heading text-xl text-primary tabular-nums sm:text-4xl">{amount === undefined ? "—" : formatPrice(amount)}</dd>
      {children}
    </div>
  );
}

export function CashBoard() {
  // L'écran reste ouvert : le journal suit le jour
  const today = shopDay.format(useNow());
  const [shop, setShop] = useCashShop();
  // Relu au même rythme que l'argent des livreurs : les deux se comparent
  const journal = useDailyPayments(today, true, 30_000);
  const pending = useQuery({
    queryKey: pendingKey,
    queryFn: handoversService.pending,
    staleTime: 0,
    refetchInterval: 30_000,
  });
  // Une réception sans réponse reste affichée telle qu'envoyée, même si la liste a changé
  const [held, setHeld] = useState<CourierCash | null>(null);
  const [received, setReceived] = useState<Receipt>();
  const listed = pending.data ?? [];
  const cards = !held ? listed
    : listed.some((cash) => cash.courierId === held.courierId)
      ? listed.map((cash) => (cash.courierId === held.courierId ? held : cash))
      : [held, ...listed];
  const outside = listed.reduce((sum, cash) => sum + Math.round(cash.total * 100), 0);

  return (
    <>
      <Header title="Caisse des livreurs" />
      <main className="flex flex-col gap-4 p-4 sm:p-6">
        {/* Sur téléphone, ce qu'il faut recevoir passe avant les totaux */}
        <div className="grid items-start gap-4 lg:grid-cols-[minmax(0,2fr)_minmax(0,3fr)] max-lg:contents">
          <div className="space-y-3 max-lg:order-1">
            {pending.isPending && <ListSkeleton label="Chargement de la caisse" />}
            {pending.isError && <ListError title="Impossible de lire l’argent des livreurs" onRetry={() => void pending.refetch()} />}
            {pending.data && !pending.isError && !cards.length && (
              <EmptyState title="Tout est rentré" text={!received ? "Aucun livreur n’a d’argent à remettre."
                : `${formatPrice(received.counted)} reçus. ${!received.gap ? "Le compte est juste."
                  : `${received.gap < 0 ? "Manque" : "Excédent"} de ${formatPrice(Math.abs(received.gap) / 100)}, noté dans le journal.`}`} />
            )}
            {!!cards.length && (
              <>
                <ShopSelect label="Caisse qui reçoit" value={shop} onChange={setShop} />
                {cards.map((cash) => <HandoverForm key={cash.courierId} cash={cash} shop={shop} onHold={setHeld} onReceived={setReceived} />)}
              </>
            )}
          </div>
          <div className="max-lg:order-3">
            {journal.isError && <ListError title="Impossible de charger le journal du jour" onRetry={() => void journal.refetch()} />}
            {journal.data && !journal.isError && <Journal data={journal.data} />}
          </div>
        </div>
        <dl className="grid grid-cols-2 gap-3 max-lg:order-2 lg:order-first">
          <Total label="En caisse (espèces), aujourd’hui" amount={journal.data?.netCash} highlight>
            <dd className="text-xs text-muted-foreground">Encaissements et espèces des livreurs, moins remboursements</dd>
          </Total>
          <Total label="Chez les livreurs" amount={pending.data && outside / 100}>
            {pending.data?.map((cash) => (
              <dd key={cash.courierId} className="text-xs text-muted-foreground">
                {cash.courierName} · {cash.payments.length} encaissement{cash.payments.length > 1 ? "s" : ""}
              </dd>
            ))}
            {pending.data && !pending.data.length && <dd className="text-xs text-muted-foreground">Aucune somme dehors</dd>}
          </Total>
        </dl>
      </main>
    </>
  );
}
