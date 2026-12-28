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
import { formatInstantHour, formatPrice } from "@/lib/format";
import { cn } from "@/lib/utils";
import { dashboardKeys, orderKeys, useDailyPayments } from "@/queries/orders";
import { handoversService } from "@/services/tours";
import type { CourierCash, DailyPaymentsSummary, Shop } from "@/types";
import type { Schemas } from "@boura/api-types";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Banknote } from "lucide-react";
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

/** « 138 », « 138,5 » ou « 138,000 » en centimes ; rien pour le reste. */
function toCents(value: string): number | null {
  const match = /^(\d{1,7})(?:[.,](\d{0,2})0*)?$/.exec(value.trim());
  return match ? Number(match[1]) * 100 + Number((match[2] ?? "").padEnd(2, "0")) : null;
}

function HandoverForm({ cash, shop }: { readonly cash: CourierCash; readonly shop: Shop }) {
  const queryClient = useQueryClient();
  const [counted, setCounted] = useState("");
  const [note, setNote] = useState("");
  const [tried, setTried] = useState(false);
  const [confirming, setConfirming] = useState(false);
  // Le total au moment de la saisie : s'il bouge, il faut recompter
  const [seen, setSeen] = useState<number>();
  const request = useRef<{ content: string; id: string }>(undefined);
  const expected = Math.round(cash.total * 100);
  const amount = toCents(counted);
  const gap = amount === null ? 0 : amount - expected;

  const save = useMutation({
    mutationFn: (dto: Schemas["CreateHandoverDto"]) => handoversService.create(dto),
    onSuccess: () => {
      // La réception suivante en est une autre, même à montant égal
      request.current = undefined;
      toast.success(`Espèces de ${cash.courierName} reçues`);
      setCounted("");
      setNote("");
      setTried(false);
      setSeen(undefined);
    },
    // Dans les options : le refus est dit même si la carte a disparu entre-temps
    onError: (error) => toast.error(error.message),
    onSettled: () => {
      setConfirming(false);
      void queryClient.invalidateQueries({ queryKey: pendingKey });
      void queryClient.invalidateQueries({ queryKey: dashboardKeys.all });
      void queryClient.invalidateQueries({ queryKey: orderKeys.all });
    },
  });

  function submit(event: FormEvent) {
    event.preventDefault();
    setTried(true);
    if (amount !== null && (gap === 0 || note.trim())) {
      setSeen(expected);
      setConfirming(true);
    }
  }

  function confirm() {
    const dto = {
      courierId: cash.courierId, shop, expectedAmount: expected / 100, countedAmount: amount! / 100,
      note: gap === 0 ? undefined : note.trim(),
    };
    // La même saisie renvoyée après une panne n'enregistre qu'une réception
    // Les encaissements soldés font partie de la saisie : d'autres sommes, un autre envoi
    const content = JSON.stringify([dto, cash.payments.map((payment) => payment.id)]);
    if (request.current?.content !== content) request.current = { content, id: crypto.randomUUID() };
    save.mutate({ ...dto, requestId: request.current.id });
  }

  return (
    <article aria-label={`Espèces de ${cash.courierName}`} className="space-y-3 rounded-xl border bg-card p-4 text-sm">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 className="font-heading text-xl text-primary">{cash.courierName}</h2>
        <Badge tone="ochre" icon={Banknote} size="sm">Chez le livreur</Badge>
      </div>
      <ul aria-label="Chez le livreur" className="divide-y">
        {cash.payments.map((payment) => (
          <li key={payment.id} className="flex items-center justify-between gap-3">
            <Link href={`/orders/${payment.orderId}`} className="flex min-h-11 items-center underline">
              n° {reference(payment.orderNumber)} · {formatInstantHour(payment.paidAt)}
            </Link>
            <span className="font-semibold tabular-nums">{formatPrice(payment.amount)}</span>
          </li>
        ))}
      </ul>
      <p className="flex justify-between gap-3 border-t pt-2 text-base font-bold">
        <span>Attendu</span>
        <span className="tabular-nums">{formatPrice(cash.total)}</span>
      </p>
      <form onSubmit={submit} noValidate className="grid gap-3">
        <label className="grid gap-1.5 font-medium">
          Montant compté (TND)
          <input className={field} inputMode="decimal" value={counted} aria-invalid={tried && amount === null}
            aria-describedby={tried && amount === null ? `${cash.courierId}-counted-error` : undefined}
            onChange={(event) => { setCounted(event.target.value); setSeen(undefined); save.reset(); }} />
        </label>
        {tried && amount === null && <FieldError id={`${cash.courierId}-counted-error`}>Saisissez le montant compté</FieldError>}
        {amount !== null && (
          <Notice tone={gap ? "red" : "teal"}>{gap ? `Écart : ${signed(gap)}` : "Le compte est juste."}</Notice>
        )}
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
        {seen !== undefined && seen !== expected && (
          <p role="alert" className="text-destructive">Le total a changé : vérifiez puis recomptez.</p>
        )}
        {save.isError && (
          <div role="alert" className="space-y-2 text-destructive">
            <p>{save.error.message}</p>
            <Button type="button" variant="outline" className="min-h-11 rounded-full"
              onClick={() => { save.reset(); void queryClient.invalidateQueries({ queryKey: pendingKey }); }}>
              Actualiser
            </Button>
          </div>
        )}
        <Button type="submit" className="min-h-11 rounded-full" disabled={save.isPending}>Confirmer la réception des espèces</Button>
      </form>
      <Dialog open={confirming && seen === expected} onOpenChange={(open) => { if (!open && !save.isPending) setConfirming(false); }}>
        <DialogContent showCloseButton={false} className="bg-herbier-canvas p-5">
          <DialogTitle className="font-heading text-xl text-primary">Confirmer la réception ?</DialogTitle>
          <DialogDescription>
            {cash.courierName} vous remet {formatPrice((amount ?? 0) / 100)} sur {formatPrice(cash.total)} attendus,
            dans la caisse de {SHOP_LABELS[shop]}.{gap !== 0 && ` Écart : ${signed(gap)}.`} Cette réception ne pourra plus être modifiée.
          </DialogDescription>
          <div className="flex justify-end gap-2">
            <Button type="button" variant="neutral" className="min-h-11 rounded-full" disabled={save.isPending} onClick={() => setConfirming(false)}>
              Retour
            </Button>
            <Button type="button" className="min-h-11 rounded-full" disabled={save.isPending} onClick={confirm}>
              Confirmer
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
        + (handover.gap ? ` · écart ${signed(Math.round(handover.gap * 100))} : ${handover.note}` : ""),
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
    <div className={cn("rounded-xl border p-4", highlight ? "bg-rose-soft" : "bg-card")}>
      <dt className="text-sm font-semibold text-mauve">{label}</dt>
      <dd className="font-heading text-4xl text-primary tabular-nums">{amount === undefined ? "—" : formatPrice(amount)}</dd>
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
  const outside = (pending.data ?? []).reduce((sum, cash) => sum + Math.round(cash.total * 100), 0);

  return (
    <>
      <Header title="Caisse des livreurs" />
      <main className="space-y-4 p-4 sm:p-6">
        <dl className="grid gap-3 sm:grid-cols-2">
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
        {/* Sur ordinateur : ce qu'il reste à recevoir à gauche, ce qui s'est passé à droite */}
        <div className="grid items-start gap-4 lg:grid-cols-[minmax(0,2fr)_minmax(0,3fr)]">
          <div className="space-y-3">
            {pending.isPending && <ListSkeleton label="Chargement de la caisse" />}
            {pending.isError && <ListError title="Impossible de lire l’argent des livreurs" onRetry={() => void pending.refetch()} />}
            {pending.data && !pending.isError && !pending.data.length && (
              <EmptyState title="Tout est rentré" text="Aucun livreur n’a d’argent à remettre." />
            )}
            {!!pending.data?.length && (
              <>
                <ShopSelect label="Caisse qui reçoit" value={shop} onChange={setShop} />
                {pending.data.map((cash) => <HandoverForm key={cash.courierId} cash={cash} shop={shop} />)}
              </>
            )}
          </div>
          <div>
            {journal.isError && <ListError title="Impossible de charger le journal du jour" onRetry={() => void journal.refetch()} />}
            {journal.data && !journal.isError && <Journal data={journal.data} />}
          </div>
        </div>
      </main>
    </>
  );
}
