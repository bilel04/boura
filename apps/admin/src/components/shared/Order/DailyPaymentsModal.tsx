"use client";

import { SHOP_LABELS } from "@/components/shared/ShopSelect";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogTitle,
} from "@/components/ui/dialog";
import { Skeleton } from "@/components/ui/skeleton";
import { formatDate, formatPrice } from "@/lib/format";
import { useDailyPayments } from "@/queries/orders";
import { X } from "lucide-react";
import type { DailyPaymentsSummary } from "@/types";
import Link from "next/link";
import type { RefObject } from "react";
import { PAYMENT_METHOD_LABELS } from "./order-payments.helpers";

const receiptTime = new Intl.DateTimeFormat("fr-TN", {
  timeZone: "Africa/Tunis",
  hour: "2-digit",
  minute: "2-digit",
});

function Figures({ label, items, className }: {
  readonly label: string;
  readonly items: readonly { label: string; value: string; detail?: string; highlight?: boolean }[];
  readonly className?: string;
}) {
  return (
    <dl aria-label={label} className={`grid grid-cols-2 gap-2 sm:grid-cols-4 ${className ?? ""}`}>
      {items.map((item) => (
        <div
          key={item.label}
          className={`min-w-0 space-y-1 rounded-xl border p-3 ${item.highlight ? "bg-rose-soft" : "bg-card"}`}
        >
          <dt className="text-sm text-muted-foreground">{item.label}</dt>
          {item.highlight ? (
            <dd className="font-heading text-2xl text-primary tabular-nums">
              {item.value.replace(/ TND$/, "")}<span className="text-sm"> TND</span>
            </dd>
          ) : (
            <dd className="font-semibold tabular-nums">{item.value}</dd>
          )}
          {item.detail && <dd className="text-xs text-muted-foreground">{item.detail}</dd>}
        </div>
      ))}
    </dl>
  );
}

const orderCount = (count: number) => `${count} commande${count !== 1 ? "s" : ""}`;

function PaymentJournal({ data }: { data: DailyPaymentsSummary }) {
  const settled = data.orders.filter(
    (order) => order.paymentLabel === "Payé",
  ).length;
  const receipts = data.orders
    .flatMap((order) =>
      order.paymentHistory.map((payment) => ({ order, payment })),
    )
    .sort(
      (a, b) => Date.parse(b.payment.paidAt) - Date.parse(a.payment.paidAt),
    );

  return (
    <>
      <Figures
        label="Encaissements"
        items={[
          { label: "Total encaissé", value: formatPrice(data.totalCollected), highlight: true },
          { label: "Commandes payées", value: formatPrice(data.fullyPaid), detail: orderCount(settled) },
          { label: "Acomptes et partiels", value: formatPrice(data.partiallyPaid), detail: orderCount(data.totalOrders - settled) },
          { label: "Commandes avec paiement", value: String(data.totalOrders) },
        ]}
      />
      <h3 className="font-heading text-lg text-primary">Caisses</h3>
      <Figures
        label="Totaux des caisses"
        items={[
          { label: "Remboursé", value: formatPrice(data.totalRefunded) },
          { label: "Net", value: formatPrice(data.netCollected) },
          { label: "Net en espèces", value: formatPrice(data.netCash) },
          { label: "Chez les livreurs", value: formatPrice(data.withCouriers) },
        ]}
      />
      <ul aria-label="Caisses en espèces" className="grid gap-2 sm:grid-cols-2">
        {data.cashBoxes.map((box) => (
          <li key={box.shop} className="rounded-xl border bg-card p-3">
            <p className="text-sm text-muted-foreground">Caisse {SHOP_LABELS[box.shop]}</p>
            <p className="font-semibold tabular-nums">{formatPrice(box.netCash)}</p>
            <p className="text-xs text-muted-foreground">
              {formatPrice(box.cashIn)} reçus · {formatPrice(box.refunded)} rendus
            </p>
          </li>
        ))}
      </ul>
      {data.handovers.length > 0 && (
        <ul aria-label="Remises des livreurs" className="divide-y rounded-xl border bg-card">
          {data.handovers.map((handover) => (
            <li key={handover.id} className="flex items-start justify-between gap-3 px-3 py-2">
              <span className="min-w-0">
                <span className="block break-words font-medium">Remise de {handover.courierName}</span>
                <span className="block break-words text-xs text-muted-foreground">
                  {receiptTime.format(new Date(handover.receivedAt))} · caisse {SHOP_LABELS[handover.shop]} · reçu par {handover.receivedByName}
                  {handover.gap !== 0 && ` · écart ${formatPrice(handover.gap)} : ${handover.note}`}
                </span>
              </span>
              <span className="self-center whitespace-nowrap font-semibold tabular-nums">{formatPrice(handover.countedAmount)}</span>
            </li>
          ))}
        </ul>
      )}
      {receipts.length === 0 ? (
        <p className="rounded-xl border bg-card p-6 text-center">
          Aucun paiement enregistré pour cette journée.
        </p>
      ) : (
        <ul
          aria-label="Encaissements du jour"
          className="divide-y rounded-xl border bg-card"
        >
          {receipts.map(({ order, payment }) => (
            <li
              key={payment.id}
              className="grid min-w-0 grid-cols-[minmax(0,1fr)_auto] items-start gap-x-3 px-3 py-2 sm:grid-cols-[4rem_minmax(0,1fr)_minmax(8rem,auto)_auto] sm:items-center"
            >
              <time
                dateTime={payment.paidAt}
                className="col-start-1 row-start-2 text-xs text-muted-foreground sm:row-start-1"
              >
                {receiptTime.format(new Date(payment.paidAt))}
              </time>
              <Link
                href={`/orders/${order.id}`}
                className="col-start-1 row-start-1 flex min-h-11 min-w-0 flex-col justify-center rounded-md hover:underline sm:col-start-2"
              >
                <span className="break-words font-medium">
                  {order.customerName}
                </span>
                <span className="break-words text-xs text-muted-foreground">
                  {order.orderNumber}
                  {order.status === "CANCELLED" && " · annulée"}
                </span>
              </Link>
              <span className="col-start-1 row-start-3 text-xs text-muted-foreground sm:col-start-3 sm:row-start-1 sm:text-sm">
                {payment.paymentType === "DEPOSIT" ? "Acompte" : "Paiement"} ·{" "}
                {PAYMENT_METHOD_LABELS[payment.paymentMethod]} ·{" "}
                {payment.courierName ? `reçu par ${payment.courierName}` : SHOP_LABELS[payment.shop]}
              </span>
              <span className="col-start-2 row-start-1 self-center whitespace-nowrap text-right font-semibold tabular-nums sm:col-start-4">
                {formatPrice(payment.amount)}
              </span>
            </li>
          ))}
        </ul>
      )}
      {data.refunds.length > 0 && (
        <ul
          aria-label="Remboursements du jour"
          className="divide-y rounded-xl border bg-card"
        >
          {data.refunds.map((refund) => (
            <li key={refund.id} className="flex items-start justify-between gap-3 px-3 py-2">
              <Link
                href={`/orders/${refund.orderId}`}
                className="flex min-h-11 min-w-0 flex-col justify-center rounded-md hover:underline"
              >
                <span className="break-words font-medium">
                  {refund.customerName}
                </span>
                <span className="break-words text-xs text-muted-foreground">
                  {receiptTime.format(new Date(refund.refundedAt))} · Remboursement ·{" "}
                  {refund.orderNumber} · {refund.reason}
                  {refund.voidedAt && " · écriture annulée"}
                </span>
              </Link>
              <span
                className={`self-center whitespace-nowrap font-semibold tabular-nums ${refund.voidedAt ? "line-through" : ""}`}
              >
                − {formatPrice(refund.amount)}
              </span>
            </li>
          ))}
        </ul>
      )}
    </>
  );
}

export function DailyPaymentsModal({
  open,
  date,
  triggerRef,
  onOpenChange,
}: {
  open: boolean;
  date?: string;
  triggerRef?: RefObject<HTMLButtonElement | null>;
  onOpenChange: (open: boolean) => void;
}) {
  const query = useDailyPayments(date, open);
  const displayDate = query.data?.date ?? date;

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent
        restoreFocusTo={triggerRef}
        showCloseButton={false}
        className="max-h-[92dvh] overflow-y-auto bg-herbier-canvas p-5 sm:max-w-3xl"
      >
        <header className="flex items-start justify-between gap-2">
          <div className="space-y-2">
            <DialogTitle className="font-heading text-2xl text-primary">
              Revenus du jour
            </DialogTitle>
            <DialogDescription>
              {displayDate
                ? formatDate(displayDate + "T12:00:00", "EEEE d MMMM yyyy")
                : "Détail des encaissements"}
            </DialogDescription>
          </div>
          <Button
            type="button"
            variant="outline"
            size="icon"
            className="size-11 shrink-0"
            aria-label="Fermer la fenêtre"
            onClick={() => onOpenChange(false)}
          >
            <X aria-hidden className="size-5" />
          </Button>
        </header>
        {query.isPending ? (
          <div
            className="grid grid-cols-2 gap-2 sm:grid-cols-4"
            role="status"
            aria-label="Chargement des paiements"
          >
            {[0, 1, 2, 3].map((key) => (
              <Skeleton key={key} className="h-20 rounded-xl" />
            ))}
          </div>
        ) : query.isError ? (
          <div className="rounded-xl border bg-card p-4">
            <p role="alert">Impossible de charger les encaissements.</p>
            <Button
              type="button"
              variant="outline"
              className="mt-3 min-h-11 rounded-full"
              onClick={() => query.refetch()}
            >
              Réessayer
            </Button>
          </div>
        ) : (
          query.data && <PaymentJournal data={query.data} />
        )}
        <footer className="flex justify-end">
          <Button type="button" variant="neutral" onClick={() => onOpenChange(false)}>
            Fermer
          </Button>
        </footer>
      </DialogContent>
    </Dialog>
  );
}
