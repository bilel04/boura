"use client";

import { useState } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { format } from "date-fns";
import { fr } from "date-fns/locale";
import { toast } from "sonner";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogFooter,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Skeleton } from "@/components/ui/skeleton";
import {
  Tag,
  Loader2,
  Plus,
  CreditCard,
  Banknote,
  CheckCircle,
} from "lucide-react";
import {
  useOrderPayments,
  useRecordDeposit,
  useRecordPayment,
} from "@/queries/payments";
import { formatPrice } from "@/lib/format";
import type { Order, OrderPayment, PaymentMethod } from "@/types";
import {
  depositSchema,
  paymentSchema,
  PAYMENT_METHOD_ICONS,
  PAYMENT_METHOD_LABELS,
  type DepositFormValues,
  type PaymentFormValues,
} from "./order-payments.helpers";

import { ApplyDiscountModal } from "./ApplyDiscountModal";
import { PAYMENT_METHODS, PAYMENT_STATUSES, PAYMENT_TYPES } from "@/lib/enums";

// ─── Record Deposit Modal (DRAFT only) ───────────────────────────────────────

interface RecordDepositModalProps {
  readonly order: Order;
  readonly open: boolean;
  readonly onClose: () => void;
}

function RecordDepositModal({ order, open, onClose }: RecordDepositModalProps) {
  const { mutate, isPending } = useRecordDeposit(order.id);

  const {
    register,
    handleSubmit,
    reset,
    formState: { errors },
  } = useForm<DepositFormValues>({
    resolver: zodResolver(depositSchema),
    defaultValues: { amount: 0, notes: "" },
  });

  function onSubmit(values: DepositFormValues) {
    mutate(values, {
      onSuccess: () => {
        toast.success("Acompte enregistré");
        reset();
        onClose();
      },
      onError: () => {
        toast.error("Erreur lors de l'enregistrement");
      },
    });
  }

  function handleClose() {
    reset();
    onClose();
  }

  return (
    <Dialog open={open} onOpenChange={(v) => !v && handleClose()}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>Enregistrer un acompte</DialogTitle>
        </DialogHeader>

        <form onSubmit={handleSubmit(onSubmit)} className="space-y-4 py-2">
          <p className="text-sm text-muted-foreground">
            Acompte sur commande provisoire —{" "}
            <span className="font-medium text-foreground">
              {order.orderNumber}
            </span>
          </p>

          {/* Montant */}
          <div className="space-y-1.5">
            <Label htmlFor="deposit-amount">Montant (TND) *</Label>
            <input
              id="deposit-amount"
              type="number"
              min={0}
              step="0.01"
              placeholder="0.00"
              {...register("amount", { valueAsNumber: true })}
              className="input-field w-full"
            />
            {errors.amount && (
              <p className="text-xs text-destructive">
                {errors.amount.message}
              </p>
            )}
          </div>

          {/* Notes */}
          <div className="space-y-1.5">
            <Label htmlFor="deposit-notes">
              Notes <span className="text-muted-foreground">(optionnel)</span>
            </Label>
            <input
              id="deposit-notes"
              {...register("notes")}
              placeholder="Ex: Acompte reçu en espèces"
              className="input-field w-full"
            />
          </div>

          <DialogFooter className="pt-2">
            <Button
              type="button"
              variant="outline"
              onClick={handleClose}
              disabled={isPending}
            >
              Annuler
            </Button>
            <Button type="submit" disabled={isPending}>
              {isPending && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
              Enregistrer
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}

// ─── Record Payment Modal ─────────────────────────────────────────────────────

interface RecordPaymentModalProps {
  readonly order: Order;
  readonly open: boolean;
  readonly onClose: () => void;
}

function RecordPaymentModal({ order, open, onClose }: RecordPaymentModalProps) {
  const { mutate, isPending } = useRecordPayment(order.id);
  const remaining = order.finalAmount - order.paidAmount;

  const {
    register,
    handleSubmit,
    watch,
    reset,
    formState: { errors },
  } = useForm<PaymentFormValues>({
    resolver: zodResolver(paymentSchema),
    defaultValues: {
      amount: Math.max(remaining, 0),
      discountAmount: 0,
      paymentMethod: PAYMENT_METHODS[0],
      paymentStatus: PAYMENT_STATUSES[0],
    },
  });

  const amount = watch("amount") ?? 0;
  const discountAmount = watch("discountAmount") ?? 0;
  const paymentStatus = watch("paymentStatus");
  const effectiveAmount = Math.max(0, amount - discountAmount);

  function onSubmit(values: PaymentFormValues) {
    mutate(values, {
      onSuccess: () => {
        toast.success("Paiement enregistré");
        reset();
        onClose();
      },
      onError: () => {
        toast.error("Erreur lors de l'enregistrement");
      },
    });
  }

  function handleClose() {
    reset();
    onClose();
  }

  return (
    <Dialog open={open} onOpenChange={(v) => !v && handleClose()}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>Enregistrer un paiement</DialogTitle>
        </DialogHeader>

        <form onSubmit={handleSubmit(onSubmit)} className="space-y-4 py-2">
          {/* Montant */}
          <div className="space-y-1.5">
            <Label htmlFor="amount">Montant reçu (TND) *</Label>
            <input
              id="amount"
              type="number"
              min={0}
              step="0.01"
              placeholder="0.00"
              {...register("amount", { valueAsNumber: true })}
              className="input-field w-full"
            />
            {errors.amount && (
              <p className="text-xs text-destructive">
                {errors.amount.message}
              </p>
            )}
          </div>

          {/* Remise sur ce paiement */}
          <div className="space-y-1.5">
            <Label htmlFor="discountAmount">
              Remise sur ce paiement (TND){" "}
              <span className="text-muted-foreground">(optionnel)</span>
            </Label>
            <input
              id="discountAmount"
              type="number"
              min={0}
              step="0.01"
              placeholder="0.00"
              {...register("discountAmount", { valueAsNumber: true })}
              className="input-field w-full"
            />
            {discountAmount > 0 && (
              <p className="text-xs text-muted-foreground">
                Montant effectif :{" "}
                <span className="font-medium text-foreground">
                  {formatPrice(effectiveAmount)}
                </span>
              </p>
            )}
          </div>

          {/* Méthode */}
          <div className="space-y-1.5">
            <Label>Méthode de paiement *</Label>
            <div className="grid grid-cols-2 gap-2">
              {PAYMENT_METHODS.map((method) => (
                <label
                  key={method}
                  className={`flex items-center gap-2 px-3 py-2.5 rounded-lg border cursor-pointer transition-colors ${
                    watch("paymentMethod") === method
                      ? "border-primary bg-primary/5 text-primary"
                      : "border-border text-muted-foreground hover:border-border/80"
                  }`}
                >
                  <input
                    type="radio"
                    value={method}
                    {...register("paymentMethod")}
                    className="sr-only"
                  />
                  {PAYMENT_METHOD_ICONS[method]}
                  <span className="text-sm font-medium">
                    {PAYMENT_METHOD_LABELS[method]}
                  </span>
                </label>
              ))}
            </div>
          </div>

          {/* Statut */}
          <div className="space-y-1.5">
            <Label>Statut du règlement *</Label>
            <div className="grid grid-cols-2 gap-2">
              {(
                [
                  {
                    value: PAYMENT_STATUSES[0],
                    label: "Soldé",
                    sub: "Commande réglée",
                  },
                  {
                    value: PAYMENT_STATUSES[1],
                    label: "Partiel",
                    sub: "Reste à payer",
                  },
                ] as const
              ).map((opt) => (
                <label
                  key={opt.value}
                  className={`flex flex-col gap-0.5 px-3 py-2.5 rounded-lg border cursor-pointer transition-colors ${
                    paymentStatus === opt.value
                      ? "border-primary bg-primary/5"
                      : "border-border hover:border-border/80"
                  }`}
                >
                  <input
                    type="radio"
                    value={opt.value}
                    {...register("paymentStatus")}
                    className="sr-only"
                  />
                  <span
                    className={`text-sm font-semibold ${
                      paymentStatus === opt.value
                        ? "text-primary"
                        : "text-foreground"
                    }`}
                  >
                    {opt.label}
                  </span>
                  <span className="text-xs text-muted-foreground">
                    {opt.sub}
                  </span>
                </label>
              ))}
            </div>
          </div>

          {/* Notes */}
          <div className="space-y-1.5">
            <Label htmlFor="notes">
              Notes <span className="text-muted-foreground">(optionnel)</span>
            </Label>
            <input
              id="notes"
              {...register("notes")}
              placeholder="Ex: Paiement reçu en espèces"
              className="input-field w-full"
            />
          </div>

          <DialogFooter className="pt-2">
            <Button
              type="button"
              variant="outline"
              onClick={handleClose}
              disabled={isPending}
            >
              Annuler
            </Button>
            <Button type="submit" disabled={isPending}>
              {isPending && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
              Enregistrer
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}

// ─── Payment Row ──────────────────────────────────────────────────────────────

function PaymentRow({ payment }: { readonly payment: OrderPayment }) {
  return (
    <div className="flex items-start justify-between py-3 px-4">
      <div className="flex min-w-0 items-start gap-3">
        <div className="mt-0.5 flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-muted text-muted-foreground">
          {PAYMENT_METHOD_ICONS[payment.paymentMethod]}
        </div>
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
            <span className="text-sm font-medium">
              {PAYMENT_METHOD_LABELS[payment.paymentMethod]}
            </span>
            <span
              className={`inline-flex items-center rounded-full px-2 py-0.5 text-xs font-medium ${
                payment.paymentStatus === PAYMENT_STATUSES[0]
                  ? "bg-green-100 text-green-700"
                  : "bg-amber-100 text-amber-700"
              }`}
            >
              {payment.paymentStatus === PAYMENT_STATUSES[0]
                ? "Soldé"
                : "Partiel"}
            </span>
            {payment.paymentType === PAYMENT_TYPES[0] && (
              <span className="inline-flex items-center rounded-full bg-blue-100 px-2 py-0.5 text-xs font-medium text-blue-700">
                Acompte
              </span>
            )}
          </div>
          <p className="text-xs text-muted-foreground mt-0.5">
            {format(new Date(payment.paidAt), "d MMM yyyy à HH:mm", {
              locale: fr,
            })}
          </p>
          {payment.notes && (
            <p className="text-xs italic text-muted-foreground mt-0.5">
              {payment.notes}
            </p>
          )}
          {payment.discountAmount > 0 && (
            <p className="text-xs text-muted-foreground mt-0.5">
              Remise : -{formatPrice(payment.discountAmount)}
            </p>
          )}
        </div>
      </div>
      <span className="text-sm font-semibold shrink-0">
        {formatPrice(payment.amount)}
      </span>
    </div>
  );
}

// ─── Financial Summary ────────────────────────────────────────────────────────

function DraftFinancialSummary({ order }: { readonly order: Order }) {
  const restProvisoire = Math.max(0, order.totalAmount - order.depositAmount);

  return (
    <div className="rounded-xl border bg-card divide-y">
      {/* Badge provisoire */}
      <div className="flex items-center justify-between px-4 py-3">
        <span className="text-sm text-muted-foreground">Devis provisoire</span>
        <span className="inline-flex items-center rounded-full bg-blue-100 px-2.5 py-0.5 text-xs font-medium text-blue-700">
          Brouillon
        </span>
      </div>

      {/* Montant provisoire */}
      <div className="flex justify-between items-center px-4 py-3 bg-muted/30">
        <span className="text-sm font-semibold">Montant provisoire</span>
        <span className="text-base font-bold">
          {order.totalAmount > 0 ? formatPrice(order.totalAmount) : "—"}
        </span>
      </div>

      {/* Acompte versé */}
      <div className="flex justify-between items-center px-4 py-3">
        <span className="text-sm text-muted-foreground">Acompte versé</span>
        <span className="text-sm font-medium text-blue-600">
          {order.depositAmount > 0 ? formatPrice(order.depositAmount) : "—"}
        </span>
      </div>

      {/* Reste */}
      <div className="flex justify-between items-center px-4 py-3 rounded-b-xl bg-muted/20">
        <span className="text-sm text-muted-foreground">Reste à confirmer</span>
        <span className="text-sm font-semibold text-muted-foreground">
          {order.totalAmount > 0 ? formatPrice(restProvisoire) : "—"}
        </span>
      </div>
    </div>
  );
}

function FinancialSummary({
  order,
  onApplyDiscount,
}: {
  readonly order: Order;
  readonly onApplyDiscount: () => void;
}) {
  if (order.status === "DRAFT") {
    return <DraftFinancialSummary order={order} />;
  }
  const remaining = Math.max(0, order.finalAmount - order.paidAmount);
  const hasDiscount = order.discountAmount > 0;
  const canDiscount =
    !["CANCELLED", "DELIVERED"].includes(order.status) &&
    !["PAID"].includes(order.paymentStatus);

  return (
    <div className="rounded-xl border bg-card divide-y">
      {/* Total original */}
      <div className="flex justify-between items-center px-4 py-3">
        <span className="text-sm text-muted-foreground">Total commande</span>
        <div className="flex items-center gap-3">
          <span className="text-sm font-medium">
            {formatPrice(order.totalAmount)}
          </span>
          {canDiscount && (
            <button
              onClick={onApplyDiscount}
              className="flex items-center gap-1 text-xs text-muted-foreground hover:text-primary transition-colors"
              title="Appliquer une remise"
            >
              <Tag className="h-3.5 w-3.5" />
              {hasDiscount ? "Modifier" : "Remise"}
            </button>
          )}
        </div>
      </div>

      {/* Remise commande */}
      {hasDiscount && (
        <div className="flex justify-between items-center px-4 py-3">
          <div>
            <span className="text-sm text-muted-foreground">
              Remise commande
            </span>
            {order.discountNotes && (
              <p className="text-xs text-muted-foreground italic mt-0.5">
                {order.discountNotes}
              </p>
            )}
          </div>
          <span className="text-sm font-medium text-green-600">
            -{formatPrice(order.discountAmount)}
          </span>
        </div>
      )}

      {/* Montant final */}
      <div className="flex justify-between items-center px-4 py-3 bg-muted/30">
        <span className="text-sm font-semibold">À payer</span>
        <span className="text-base font-bold">
          {formatPrice(order.finalAmount)}
        </span>
      </div>

      {/* Payé */}
      <div className="flex justify-between items-center px-4 py-3">
        <span className="text-sm text-muted-foreground">Déjà payé</span>
        <span className="text-sm font-medium text-green-600">
          {formatPrice(order.paidAmount)}
        </span>
      </div>

      {/* Reste */}
      <div
        className={`flex justify-between items-center px-4 py-3 rounded-b-xl ${
          remaining === 0 ? "bg-green-50" : "bg-amber-50"
        }`}
      >
        <span
          className={`text-sm font-semibold ${
            remaining === 0 ? "text-green-700" : "text-amber-700"
          }`}
        >
          {remaining === 0 ? "Commande soldée" : "Reste à payer"}
        </span>
        <span
          className={`text-base font-bold ${
            remaining === 0 ? "text-green-700" : "text-amber-700"
          }`}
        >
          {remaining === 0 ? "✓" : formatPrice(remaining)}
        </span>
      </div>
    </div>
  );
}

// ─── Main Component ───────────────────────────────────────────────────────────

interface OrderPaymentsPanelProps {
  readonly order: Order;
}

export function OrderPaymentsPanel({ order }: OrderPaymentsPanelProps) {
  const [modalOpen, setModalOpen] = useState(false);
  const { data: payments, isLoading } = useOrderPayments(order.id);
  const [discountOpen, setDiscountOpen] = useState(false);

  const isDraft = order.status === "DRAFT";
  const remaining = Math.max(0, order.finalAmount - order.paidAmount);
  const isSolde =
    order.paymentStatus === "PAID" ||
    (order.finalAmount > 0 && remaining === 0);
  const canRecord = order.status !== "CANCELLED" && (isDraft || !isSolde);

  return (
    <div className="space-y-4">
      {/* Récapitulatif financier */}
      <FinancialSummary
        order={order}
        onApplyDiscount={() => setDiscountOpen(true)}
      />

      {/* Historique paiements / acomptes */}
      <div className="rounded-xl border bg-card">
        <div className="flex items-center justify-between border-b px-4 py-3">
          <div className="flex items-center gap-2">
            <CreditCard className="h-4 w-4 text-muted-foreground" />
            <h2 className="font-semibold text-sm">
              {isDraft ? "Acomptes" : "Paiements"}
            </h2>
            {payments && payments.length > 0 && (
              <span className="rounded-full bg-muted px-2 py-0.5 text-xs font-medium">
                {payments.length}
              </span>
            )}
          </div>

          {canRecord && (
            <Button
              size="sm"
              variant="outline"
              onClick={() => setModalOpen(true)}
              className="h-8 gap-1.5 text-xs"
            >
              <Plus className="h-3.5 w-3.5" />
              {isDraft ? "Acompte" : "Enregistrer"}
            </Button>
          )}
          {!canRecord && order.paymentStatus === "PAID" && (
            <div className="flex items-center gap-1.5 text-sm font-medium text-green-600">
              <CheckCircle className="h-4 w-4" />
              Commande payée
            </div>
          )}
        </div>

        {/* Liste */}
        {isLoading && (
          <div className="divide-y">
            {Array.from({ length: 2 }).map((_, i) => (
              <div key={i} className="flex items-center gap-3 px-4 py-3">
                <Skeleton className="h-7 w-7 rounded-full" />
                <div className="flex-1 space-y-1.5">
                  <Skeleton className="h-4 w-32" />
                  <Skeleton className="h-3 w-24" />
                </div>
                <Skeleton className="h-4 w-16" />
              </div>
            ))}
          </div>
        )}
        {!isLoading && payments && payments.length > 0 && (
          <div className="divide-y">
            {payments.map((payment) => (
              <PaymentRow key={payment.id} payment={payment} />
            ))}
          </div>
        )}
        {!isLoading && (!payments || payments.length === 0) && (
          <div className="flex flex-col items-center justify-center py-8 text-center text-muted-foreground">
            <Banknote className="h-8 w-8 mb-2 opacity-30" />
            <p className="text-sm">
              {isDraft
                ? "Aucun acompte enregistré"
                : "Aucun paiement enregistré"}
            </p>
          </div>
        )}
      </div>

      {isDraft ? (
        <RecordDepositModal
          order={order}
          open={modalOpen}
          onClose={() => setModalOpen(false)}
        />
      ) : (
        <RecordPaymentModal
          order={order}
          open={modalOpen}
          onClose={() => setModalOpen(false)}
        />
      )}
      <ApplyDiscountModal
        order={order}
        open={discountOpen}
        onClose={() => setDiscountOpen(false)}
      />
    </div>
  );
}
