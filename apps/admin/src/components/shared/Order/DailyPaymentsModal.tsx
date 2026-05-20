"use client";

import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { formatDate, formatPrice } from "@/lib/format";
import { useDailyPayments } from "@/queries/orders";
import type {
  DailyPaymentItem,
  DailyPaymentsSummary,
  PaymentHistoryItem,
} from "@/types";
import { ChevronDown, ChevronRight, Euro, Loader2 } from "lucide-react";
import Link from "next/link";
import { useState } from "react";
import { PAYMENT_METHOD_LABELS } from "./order-payments.helpers";

interface Props {
  readonly open: boolean;
  readonly onOpenChange: (open: boolean) => void;
}

const PAYMENT_TYPE_LABELS: Record<string, string> = {
  DEPOSIT: "Acompte",
  PAYMENT: "Paiement",
};

function PaymentLabelBadge({ label }: { readonly label: string }) {
  const styles: Record<string, string> = {
    Payé: "bg-primary-fixed text-primary",
    Acompte: "bg-tertiary-fixed text-tertiary",
    "Partiellement payé": "bg-tertiary-fixed text-tertiary",
  };
  return (
    <span
      className={`inline-block px-2 py-0.5 rounded-full text-xs font-medium ${styles[label] ?? "bg-surface-container text-on-surface-variant"}`}
    >
      {label}
    </span>
  );
}

function PaymentHistoryRow({
  payment,
}: {
  readonly payment: PaymentHistoryItem;
}) {
  return (
    <tr className="bg-surface-container-low/50">
      <td className="pl-10 pr-4 py-2 text-xs text-on-surface-variant">
        {formatDate(payment.paidAt, "d MMM, HH:mm")}
      </td>
      <td className="px-4 py-2 text-xs text-on-surface font-medium">
        {formatPrice(payment.amount)}
      </td>
      <td className="px-4 py-2 text-xs text-on-surface-variant">
        {PAYMENT_METHOD_LABELS[payment.paymentMethod] ?? payment.paymentMethod}
      </td>
      <td className="px-4 py-2 text-xs text-on-surface-variant">
        {PAYMENT_TYPE_LABELS[payment.paymentType] ?? payment.paymentType}
      </td>
      <td className="px-4 py-2 text-xs text-on-surface-variant italic">
        {payment.notes ?? "—"}
      </td>
    </tr>
  );
}

function OrderRow({
  order,
  index,
}: {
  readonly order: DailyPaymentItem;
  readonly index: number;
}) {
  const [expanded, setExpanded] = useState(false);
  const hasHistory = order.paymentHistory.length > 1;

  return (
    <>
      <tr
        className="hover:bg-surface-container-low transition-colors animate-row-in"
        style={{ animationDelay: `${index * 40}ms` }}
      >
        <td className="px-4 py-3 font-mono text-xs font-medium text-on-surface">
          <div className="flex items-center gap-1.5">
            {hasHistory ? (
              <button
                type="button"
                onClick={() => setExpanded((v) => !v)}
                className="text-on-surface-variant hover:text-on-surface transition-colors"
                aria-label={
                  expanded ? "Masquer l'historique" : "Voir l'historique"
                }
              >
                {expanded ? (
                  <ChevronDown className="w-3.5 h-3.5" />
                ) : (
                  <ChevronRight className="w-3.5 h-3.5" />
                )}
              </button>
            ) : (
              <span className="w-3.5" />
            )}
            <Link
              href={`/orders/${order.id}`}
              className="text-primary hover:underline"
            >
              #{order.orderNumber}
            </Link>
          </div>
        </td>
        <td className="px-4 py-3">
          <p className="text-sm font-medium text-on-surface">
            {order.customerName}
          </p>
          <p className="text-xs text-on-surface-variant">
            {order.customerPhone}
          </p>
        </td>
        <td className="px-4 py-3 text-sm text-on-surface font-semibold">
          {formatPrice(order.finalAmount)}
        </td>
        <td className="px-4 py-3 text-sm text-on-surface font-semibold">
          {formatPrice(order.paidAmount )}
        </td>
        <td className="px-4 py-3">
          {order.remainingAmount > 0 ? (
            <span className="text-sm text-error font-medium">
              -{formatPrice(order.remainingAmount)}
            </span>
          ) : (
            <span className="text-sm text-primary font-medium">—</span>
          )}
        </td>
        <td className="px-4 py-3 text-xs text-on-surface-variant">
          {PAYMENT_METHOD_LABELS[order.paymentMethod] ?? order.paymentMethod}
        </td>
        <td className="px-4 py-3">
          <PaymentLabelBadge label={order.paymentLabel} />
        </td>
      </tr>

      {expanded &&
        order.paymentHistory.map((p) => (
          <PaymentHistoryRow key={p.id} payment={p} />
        ))}
    </>
  );
}

function ModalContent({ data }: { readonly data: DailyPaymentsSummary }) {
  return (
    <div className="flex flex-col gap-4 overflow-hidden min-h-0">
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
        {[
          { label: "Commandes", value: String(data.totalOrders) },
          { label: "Total encaissé", value: formatPrice(data.totalCollected) },
          { label: "Payées (total)", value: formatPrice(data.fullyPaid) },
          {
            label: "Acomptes / partiels",
            value: formatPrice(data.partiallyPaid),
          },
        ].map(({ label, value }, i) => (
          <div
            key={label}
            className="bg-surface-container-low rounded-lg p-3 text-center animate-stat-card-in"
            style={{ animationDelay: `${i * 60}ms` }}
          >
            <p className="text-lg font-bold text-on-surface">{value}</p>
            <p className="text-xs text-on-surface-variant mt-0.5">{label}</p>
          </div>
        ))}
      </div>

      <div className="overflow-auto flex-1 rounded-lg border border-outline-variant">
        {data.orders.length === 0 ? (
          <div className="py-12 text-center text-on-surface-variant text-sm">
            Aucun paiement enregistré aujourd&apos;hui
          </div>
        ) : (
          <table className="w-full text-sm min-w-[700px]">
            <thead className="sticky top-0 bg-surface-container-low border-b border-outline-variant">
              <tr>
                {[
                  "Référence",
                  "Client",
                  "Montant dû",
                  "Encaissé",
                  "Reste",
                  "Méthode",
                  "Statut paiement",
                ].map((h) => (
                  <th
                    key={h}
                    className="px-4 py-3 text-left text-xs font-medium text-on-surface-variant uppercase tracking-wider"
                  >
                    {h}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody className="divide-y divide-outline-variant">
              {data.orders.map((order, i) => (
                <OrderRow key={order.id} order={order} index={i} />
              ))}
            </tbody>
          </table>
        )}
      </div>
    </div>
  );
}

export function DailyPaymentsModal({ open, onOpenChange }: Props) {
  const { data, isLoading } = useDailyPayments();

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-4xl max-h-[90vh] flex flex-col overflow-hidden duration-200 data-open:slide-in-from-bottom-3 data-closed:slide-out-to-bottom-3">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <Euro className="w-5 h-5" />
            Revenus du jour
            {data?.date && (
              <span className="text-sm font-normal text-on-surface-variant ml-1">
                — {formatDate(data.date)}
              </span>
            )}
          </DialogTitle>
        </DialogHeader>

        {isLoading && (
          <div className="flex items-center justify-center py-16">
            <Loader2 className="w-6 h-6 animate-spin text-on-surface-variant" />
          </div>
        )}

        {!isLoading && !data && (
          <div className="py-16 text-center text-on-surface-variant text-sm">
            Impossible de charger les données
          </div>
        )}

        {!isLoading && data && <ModalContent data={data} />}
      </DialogContent>
    </Dialog>
  );
}
