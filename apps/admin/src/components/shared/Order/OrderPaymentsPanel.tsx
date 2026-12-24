"use client";

import { ShopSelect } from "@/components/shared/ShopSelect";
import type { Shop } from "@/types";
import { Button } from "@/components/ui/button";
import { ApiError } from "@/lib/api/axios";
import { PAYMENT_METHODS } from "@/lib/enums";
import type { PaymentMethod } from "@/lib/enums";
import { formatDate, formatPrice } from "@/lib/format";
import {
  useOrderPayments,
  useRecordDeposit,
  useRecordPayment,
} from "@/queries/payments";
import type { Order, OrderPayment } from "@/types";
import { useRef, useState } from "react";
import type { FormEvent, MouseEvent, RefObject } from "react";
import { toast } from "sonner";
import { ApplyDiscountModal } from "./ApplyDiscountModal";
import { OrderRefunds } from "./OrderRefunds";
import { moneyNow } from "./OrderNow";
import { PAYMENT_METHOD_LABELS } from "./order-payments.helpers";
import { PaymentSheet } from "./PaymentSheet";
import { PaymentStatusBadge } from "./PaymentStatusBadget";

type PaymentKind = "payment" | "deposit";
const field =
  "min-h-11 w-full rounded-lg border border-herbier-field bg-background px-3 py-2";

export function RecordPaymentDialog({
  order,
  kind,
  triggerRef,
  onClose,
}: {
  order: Order;
  kind: PaymentKind;
  triggerRef: RefObject<HTMLButtonElement | null>;
  onClose: () => void;
}) {
  const deposit = kind === "deposit";
  const remaining = Math.max(
    0,
    Math.round((order.finalAmount - order.paidAmount) * 100),
  );
  const [amount, setAmount] = useState(
    deposit ? "" : (remaining / 100).toFixed(2),
  );
  const [discount, setDiscount] = useState("");
  const [method, setMethod] = useState<PaymentMethod>("CASH");
  const [shop, setShop] = useState<Shop>(order.shop);
  const [notes, setNotes] = useState("");
  const [error, setError] = useState("");
  const [verifyEntry, setVerifyEntry] = useState(false);
  const locked = useRef(false);
  const recordPayment = useRecordPayment(order.id);
  const recordDeposit = useRecordDeposit(order.id);
  const pending = recordPayment.isPending || recordDeposit.isPending;

  const receivedCents = Math.round(Number(amount) * 100);
  const discountCents = Math.round(Number(discount) * 100);
  const settlementCents = receivedCents + discountCents;
  const title = deposit ? "Enregistrer un acompte" : "Enregistrer un paiement";

  function close() {
    if (!locked.current) onClose();
  }

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (locked.current || verifyEntry) return;
    if (!deposit && settlementCents > remaining) {
      setError(
        `Le paiement et la remise dépassent le solde de ${formatPrice(remaining / 100)}.`,
      );
      return;
    }
    setError("");
    locked.current = true;
    const payment = { shop, paymentMethod: method, notes: notes.trim() || undefined };
    try {
      if (deposit) {
        await recordDeposit.mutateAsync({
          ...payment,
          amount: receivedCents / 100,
        });
      } else {
        await recordPayment.mutateAsync({
          ...payment,
          amount: settlementCents / 100,
          discountAmount: discountCents / 100,
          paymentStatus: settlementCents === remaining ? "PAID" : "PARTIAL",
        });
      }
      toast.success(deposit ? "Acompte enregistré" : "Paiement enregistré");
      onClose();
    } catch (err) {
      if (
        err instanceof ApiError &&
        err.statusCode > 0 &&
        err.statusCode < 500
      ) {
        setError(err.message);
      } else {
        setVerifyEntry(true);
        setError(
          "Vérifiez l’historique des paiements avant de ressaisir cet encaissement.",
        );
      }
    } finally {
      locked.current = false;
    }
  }

  return (
    <PaymentSheet
      title={title}
      description={
        deposit
          ? `Précommande ${order.orderNumber}`
          : `Reste à payer · ${formatPrice(remaining / 100)}`
      }
      pending={pending}
      triggerRef={triggerRef}
      onClose={close}
      onSubmit={submit}
      footer={
        verifyEntry ? (
          <Button
            type="button"
            variant="outline"
            className="min-h-11 w-full rounded-full"
            onClick={close}
          >
            Retour à la fiche
          </Button>
        ) : (
          <Button
            type="submit"
            className="min-h-11 w-full rounded-full sm:w-auto"
            disabled={pending}
          >
            {pending ? "Enregistrement…" : title}
          </Button>
        )
      }
    >
      <fieldset disabled={pending || verifyEntry} className="grid gap-3">
        <legend className="sr-only">Encaissement</legend>
        <label className="grid gap-1.5 font-medium">
          Montant reçu (TND)
          <input
            className={field}
            type="number"
            required
            min="0.01"
            step="0.01"
            value={amount}
            onChange={(event) => setAmount(event.target.value)}
          />
        </label>
        <fieldset className="grid min-w-0 grid-cols-2 gap-2">
          <legend className="mb-2 text-sm font-medium">
            Moyen de paiement
          </legend>
          {PAYMENT_METHODS.map((option) => (
            <label key={option} className="block min-w-0">
              <input
                type="radio"
                name="payment-method"
                className="peer sr-only"
                checked={method === option}
                onChange={() => setMethod(option)}
              />
              <span className="grid min-h-11 cursor-pointer place-items-center rounded-full border border-herbier-field px-2 text-center font-medium peer-checked:border-primary peer-checked:bg-primary peer-checked:text-primary-foreground peer-focus-visible:outline-2 peer-focus-visible:outline-offset-2 peer-focus-visible:outline-ring peer-disabled:cursor-default">
                {PAYMENT_METHOD_LABELS[option]}
              </span>
            </label>
          ))}
        </fieldset>
        <ShopSelect label="Caisse qui encaisse" value={shop} onChange={setShop} />
        {!deposit && (
          <details>
            <summary className="flex min-h-11 cursor-pointer items-center text-primary underline">
              Remise sur cet encaissement
            </summary>
            <label className="grid gap-1.5 font-medium">
              Remise (TND)
              <input
                type="number"
                min="0"
                step="0.01"
                className={field}
                value={discount}
                onChange={(event) => setDiscount(event.target.value)}
              />
            </label>
          </details>
        )}
        <label className="grid gap-1.5 font-medium">
          Note (facultatif)
          <input
            className={field}
            value={notes}
            onChange={(event) => setNotes(event.target.value)}
          />
        </label>
      </fieldset>
      {!deposit && (
        <p className="rounded-lg border bg-card p-3 font-medium">
          Nouveau solde ·{" "}
          {formatPrice(Math.max(0, remaining - settlementCents) / 100)}
        </p>
      )}
      {error && (
        <p role="alert" className="text-destructive">
          {error}
        </p>
      )}
    </PaymentSheet>
  );
}

function PaymentRow({ payment }: { payment: OrderPayment }) {
  const net = payment.amount - (payment.discountAmount ?? 0);
  return (
    <li className="flex items-start justify-between gap-3 py-3">
      <div className="min-w-0">
        <p className="font-medium">
          {payment.paymentType === "DEPOSIT" ? "Acompte" : "Paiement"} ·{" "}
          {PAYMENT_METHOD_LABELS[payment.paymentMethod]}
          {payment.courierId && (payment.handoverId ? " · reçu par le livreur" : " · chez le livreur")}
        </p>
        <p className="text-xs text-muted-foreground">
          {formatDate(payment.paidAt, "d MMM yyyy · HH:mm")}
        </p>
        {payment.notes && (
          <p className="break-words text-sm text-muted-foreground">
            {payment.notes}
          </p>
        )}
        {payment.discountAmount > 0 && (
          <p className="text-xs text-muted-foreground">
            Remise · {formatPrice(payment.discountAmount)}
          </p>
        )}
      </div>
      <span className="shrink-0 font-medium tabular-nums">
        {formatPrice(net)}
      </span>
    </li>
  );
}

export function OrderPaymentsPanel({ order }: { order: Order }) {
  const [action, setAction] = useState<PaymentKind | "discount" | null>(null);
  const actionTrigger = useRef<HTMLButtonElement>(null);

  function openAction(
    event: MouseEvent<HTMLButtonElement>,
    kind: PaymentKind | "discount",
  ) {
    actionTrigger.current = event.currentTarget;
    setAction(kind);
  }
  const payments = useOrderPayments(order.id);
  const isDraft = order.status === "DRAFT";
  const cancelled = order.status === "CANCELLED";
  const remaining = Math.max(
    0,
    order.finalAmount - order.paidAmount,
  );
  const canPay = !cancelled && !isDraft && remaining > 0;
  const canDiscount =
    canPay && order.status !== "DELIVERED" && order.paymentStatus !== "PAID";
  let status = order.paymentStatus;
  const refunded = status === "REFUNDED";
  if (!isDraft && !cancelled && !refunded && remaining === 0) status = "PAID";
  if (!isDraft && !cancelled && remaining > 0 && status === "PAID") {
    status = order.paidAmount > 0 ? "PARTIAL" : "PENDING";
  }

  return (
    <section
      aria-label="Paiements de la commande"
      className="overflow-hidden rounded-2xl border bg-card"
    >
      <div className="space-y-3 bg-[color-mix(in_srgb,var(--secondary-container)_42%,var(--card))] p-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="font-heading text-xl text-primary">Paiements</h2>
          <PaymentStatusBadge status={status} size="sm" />
        </div>
        <dl className="grid grid-cols-2 gap-3 text-sm">
          <div className="col-span-2">
            <dt>{moneyNow(order).label}</dt>
            <dd className="font-heading text-3xl font-semibold text-primary tabular-nums">
              {formatPrice(moneyNow(order).amount)}
            </dd>
          </div>

          <div>
            <dt>{isDraft ? "Reste à confirmer" : "Total à régler"}</dt>
            <dd className="font-semibold tabular-nums">
              {isDraft ? "À confirmer" : formatPrice(order.finalAmount)}
            </dd>
          </div>
          <div>
            <dt>Acompte reçu</dt>
            <dd className="font-semibold tabular-nums">
              {formatPrice(order.depositAmount)}
            </dd>
          </div>
          <div>
            <dt>Total encaissé</dt>
            <dd className="font-semibold tabular-nums">
              {formatPrice(order.paidAmount)}
            </dd>
          </div>
        </dl>
        {order.finalAmount > 0 && (
          <progress
            aria-label="Part du total encaissée"
            value={Math.min(
              order.finalAmount,
              Math.max(0, order.paidAmount),
            )}
            max={order.finalAmount}
            className="block h-1.5 w-full overflow-hidden rounded-full bg-card accent-primary [&::-webkit-progress-bar]:bg-card [&::-webkit-progress-value]:bg-primary [&::-moz-progress-bar]:bg-primary"
          />
        )}
      </div>
      <div className="space-y-3 p-4">
        {(isDraft || canPay || canDiscount) && (
          <div className="flex flex-wrap gap-2">
            {isDraft && (
              <Button
                className="min-h-11 rounded-full"
                onClick={(event) => openAction(event, "deposit")}
              >
                Enregistrer un acompte
              </Button>
            )}
            {canPay && (
              <Button
                className="min-h-11 rounded-full"
                onClick={(event) => openAction(event, "payment")}
              >
                Enregistrer un paiement
              </Button>
            )}
            {canDiscount && (
              <Button
                variant="outline"
                className="min-h-11 rounded-full"
                onClick={(event) => openAction(event, "discount")}
              >
                {order.discountAmount > 0
                  ? "Modifier la remise"
                  : "Appliquer une remise"}
              </Button>
            )}
          </div>
        )}
        {order.discountAmount > 0 && (
          <p className="text-sm text-muted-foreground">
            Remise commande · {formatPrice(order.discountAmount)}
            {order.discountNotes && ` · ${order.discountNotes}`}
          </p>
        )}
        {payments.isPending && (
          <p role="status" className="text-sm text-muted-foreground">
            Chargement des paiements…
          </p>
        )}
        {payments.isError && (
          <div className="flex flex-wrap items-center gap-2">
            <p role="alert" className="text-sm text-destructive">
              L’historique des paiements est indisponible.
            </p>
            <Button
              type="button"
              variant="outline"
              className="min-h-11 rounded-full"
              onClick={() => payments.refetch()}
            >
              Réessayer
            </Button>
          </div>
        )}
        {payments.isSuccess &&
          (payments.data.length > 0 ? (
            <details className="border-t">
              <summary className="min-h-11 cursor-pointer py-3 text-sm font-medium">
                Historique des paiements ({payments.data.length})
              </summary>
              <ul className="divide-y">
                {payments.data.map((payment) => (
                  <PaymentRow key={payment.id} payment={payment} />
                ))}
              </ul>
            </details>
          ) : (
            <p className="border-t pt-3 text-sm text-muted-foreground">
              {isDraft
                ? "Aucun acompte enregistré"
                : "Aucun paiement enregistré"}
            </p>
          ))}
        <OrderRefunds order={order} />
      </div>
      {action === "discount" && (
        <ApplyDiscountModal
          order={order}
          triggerRef={actionTrigger}
          open
          onClose={() => setAction(null)}
        />
      )}
      {(action === "deposit" || action === "payment") && (
        <RecordPaymentDialog
          order={order}
          kind={action}
          triggerRef={actionTrigger}
          onClose={() => setAction(null)}
        />
      )}
    </section>
  );
}
