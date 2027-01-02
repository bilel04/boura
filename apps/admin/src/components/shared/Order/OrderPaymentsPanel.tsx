"use client";

import { FieldError } from "@/components/shared/FieldError";

import { AmountBox } from "@/components/shared/AmountBox";
import { Fold } from "@/components/shared/Fold";
import { ShopSelect } from "@/components/shared/ShopSelect";
import type { Shop } from "@/types";
import { Button } from "@/components/ui/button";
import { ApiError } from "@/lib/api/axios";
import { PAYMENT_METHODS } from "@/lib/enums";
import type { PaymentMethod } from "@/lib/enums";
import { DISCOUNT_BEYOND_ITEMS } from "@/lib/discount";
import { formatDate, formatPrice } from "@/lib/format";
import {
  useOrderPayments,
  useRecordDeposit,
  useRecordPayment,
} from "@/queries/payments";
import type { Order, OrderPayment } from "@/types";
import { Banknote } from "lucide-react";
import { useRef, useState } from "react";
import type { FormEvent, MouseEvent, RefObject } from "react";
import { toast } from "sonner";
import { ApplyDiscountModal } from "./ApplyDiscountModal";
import { OrderRefunds } from "./OrderRefunds";
import { moneyNow } from "./OrderNow";
import { awaitsMandate } from "./OrderTransfers";
import { PAYMENT_METHOD_LABELS } from "./order-payments.helpers";
import { FormSheet } from "@/components/shared/FormSheet";
import { radioChipClass } from "@/components/shared/Segmented";
import { PaymentStatusBadge } from "./PaymentStatusBadget";

type PaymentKind = "payment" | "deposit";
const field =
  "min-h-11 w-full rounded-lg border border-input bg-card px-3 py-2";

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
  // Une saisie, un identifiant : la renvoyer n'encaisse pas deux fois
  const [requestId] = useState(() => crypto.randomUUID());
  const locked = useRef(false);
  const recordPayment = useRecordPayment(order.id);
  const recordDeposit = useRecordDeposit(order.id);
  const pending = recordPayment.isPending || recordDeposit.isPending;

  const receivedCents = Math.round(Number(amount) * 100);
  const discountCents = Math.round(Number(discount) * 100);
  const settlementCents = receivedCents + discountCents;
  const itemsLeft = Math.max(0, Math.round((order.finalAmount - (order.deliveryPrice ?? 0)) * 100));
  const title = deposit ? "Enregistrer un acompte" : "Encaisser";

  function close() {
    if (!locked.current) onClose();
  }

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (locked.current) return;
    // Un renvoi repart tel quel : le solde affiché peut déjà compter la première saisie
    if (!verifyEntry && !deposit && settlementCents > remaining) {
      setError(
        `Le paiement et la remise dépassent le solde de ${formatPrice(remaining / 100)}.`,
      );
      return;
    }
    if (!verifyEntry && !deposit && discountCents > itemsLeft) {
      setError(DISCOUNT_BEYOND_ITEMS);
      return;
    }
    setError("");
    locked.current = true;
    const payment = { requestId, shop, paymentMethod: method, notes: notes.trim() || undefined };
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
        setVerifyEntry(false);
        setError(err.message);
      } else {
        setVerifyEntry(true);
        setError(
          "Réponse non reçue. Réessayez ici : cette saisie ne sera comptée qu’une fois. Sinon, vérifiez l’historique avant de ressaisir.",
        );
      }
    } finally {
      locked.current = false;
    }
  }

  return (
    <FormSheet
      title={title}
      description={
        deposit
          ? `Pré-commande ${order.orderNumber}`
          : `Reste à payer · ${formatPrice(remaining / 100)}`
      }
      pending={pending}
      triggerRef={triggerRef}
      onClose={close}
      onSubmit={submit}
      footer={
        verifyEntry ? (
          <>
            <Button
              type="submit"
              className="min-h-11 w-full rounded-full sm:w-auto"
              disabled={pending}
            >
              {pending ? "Enregistrement…" : "Réessayer"}
            </Button>
            <Button
              type="button"
              variant="neutral"
              className="min-h-11 w-full rounded-full"
              disabled={pending}
              onClick={close}
            >
              Retour à la fiche
            </Button>
          </>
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
              <span className={radioChipClass}>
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
        <FieldError>
          {error}
        </FieldError>
      )}
    </FormSheet>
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
  const money = moneyNow(order);
  const rows = payments.data ?? [];
  const received = rows.reduce((sum, row) => sum + row.amount - (row.discountAmount ?? 0), 0);
  const heading = (
    <>
      Encaissements{" "}
      <span className="font-sans">
        <PaymentStatusBadge status={status} size="sm" />
      </span>
    </>
  );

  return (
    <section aria-label="Paiements de la commande" className="space-y-3 rounded-2xl border bg-card p-4">
      <AmountBox label={money.label} amount={formatPrice(money.amount)} tone={money.due ? "due" : "settled"}>
        {money.detail}
      </AmountBox>
      {isDraft && (
        <Button variant="outline" className="w-full" onClick={(event) => openAction(event, "deposit")}>
          <Banknote aria-hidden />
          Enregistrer un acompte
        </Button>
      )}
      {canPay && (
        // Un mandat attendu a son propre bouton principal ; celui-ci reste pour un paiement au comptoir
        <Button
          variant={awaitsMandate(order) ? "link" : "outline"}
          className="w-full"
          onClick={(event) => openAction(event, "payment")}
        >
          <Banknote aria-hidden />
          Encaisser
        </Button>
      )}
      {canDiscount && (
        <Button variant="link" className="px-0" onClick={(event) => openAction(event, "discount")}>
          {order.discountAmount > 0 ? "Modifier la remise" : "Appliquer une remise"}
        </Button>
      )}
      {order.discountAmount > 0 && (
        <p className="text-sm break-words text-muted-foreground">
          Remise sur les articles · {formatPrice(order.discountAmount)}
          {order.discountNotes && ` · ${order.discountNotes}`}
        </p>
      )}
      <OrderRefunds order={order} />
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
          <Button type="button" variant="outline" onClick={() => payments.refetch()}>
            Réessayer
          </Button>
        </div>
      )}
      {payments.isSuccess &&
        (rows.length > 0 ? (
          <Fold
            title={heading}
            summary={`${rows.length} encaissement${rows.length > 1 ? "s" : ""} · ${formatPrice(received)}`}
            className="-mx-4 -mb-4 rounded-t-none border-0 border-t bg-transparent"
          >
            <ul aria-label="Encaissements" className="divide-y">
              {rows.map((payment) => (
                <PaymentRow key={payment.id} payment={payment} />
              ))}
            </ul>
          </Fold>
        ) : (
          <div className="border-t pt-3">
            <h2 className="flex flex-wrap items-center gap-2 font-heading text-lg text-primary">{heading}</h2>
            <p className="text-sm text-muted-foreground">
              {isDraft ? "Aucun acompte enregistré" : "Aucun paiement enregistré"}
            </p>
          </div>
        ))}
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
