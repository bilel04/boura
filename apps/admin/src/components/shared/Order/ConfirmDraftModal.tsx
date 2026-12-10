"use client";

import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogTitle,
} from "@/components/ui/dialog";
import { formatDate, formatPrice } from "@/lib/format";
import { useConfirmDraftWithItems } from "@/queries/order-creation";
import {
  walkInItemsSchema,
  type WalkInItemsFormValues,
} from "@/schemas/order.schema";
import type { Order } from "@/types";
import { zodResolver } from "@hookform/resolvers/zod";
import { useRef, useState, type FormEvent, type RefObject } from "react";
import { useForm } from "react-hook-form";
import { toast } from "sonner";
import { Step3Items } from "./Step3Items";

interface ConfirmDraftModalProps {
  readonly open: boolean;
  readonly onClose: () => void;
  readonly triggerRef: RefObject<HTMLButtonElement | null>;
  readonly order: Order;
}

const inputClass =
  "min-h-11 w-full rounded-lg border border-herbier-field bg-background px-3 py-2";

export function ConfirmDraftModal({
  open,
  ...props
}: ConfirmDraftModalProps) {
  return open ? (
    <Confirmation key={props.order.id} {...props} />
  ) : null;
}

function Confirmation({
  onClose,
  order,
  triggerRef,
}: Omit<ConfirmDraftModalProps, "open">) {
  const [step, setStep] = useState(1);
  const [paymentMode, setPaymentMode] = useState("none");
  const [discountMode, setDiscountMode] = useState("amount");
  const [discount, setDiscount] = useState(
    String(Number(order.discountAmount) || ""),
  );
  const [partialAmount, setPartialAmount] = useState("");
  const [notes, setNotes] = useState("");
  const [error, setError] = useState("");
  const locked = useRef(false);
  const { mutateAsync, isPending } = useConfirmDraftWithItems(order.id);
  const form = useForm<WalkInItemsFormValues>({
    resolver: zodResolver(walkInItemsSchema),
    defaultValues: {
      items: (order.items ?? []).map((item) => ({
        productType: item.productType,
        bouquetId: item.bouquetId,
        bouquetName: item.bouquetName,
        thumbnail: item.bouquetImage,
        quantity: item.quantity,
        unitPrice: Number(item.unitPrice),
        customComposition: item.customComposition?.map((product) => ({
          ...product,
          unitPrice: Number(product.unitPrice),
        })),
      })),
    },
  });

  const items = form.watch("items");
  // Calculs en centimes, conformément à la précision des colonnes de paiement.
  const subtotal = items.reduce(
    (sum, item) => sum + Math.round(item.unitPrice * item.quantity * 100),
    0,
  );
  const delivery = Math.round(Number(order.deliveryPrice ?? 0) * 100);
  const previouslyPaid = Math.round(Number(order.paidAmount ?? 0) * 100);
  const beforeDiscount = subtotal + delivery;
  const discountAmount =
    discountMode === "percent"
      ? Math.round((beforeDiscount * Number(discount)) / 100)
      : Math.round(Number(discount) * 100);
  const total = Math.max(0, beforeDiscount - discountAmount);
  const balance = Math.max(0, total - previouslyPaid);
  const payment =
    paymentMode === "full"
      ? balance
      : paymentMode === "partial"
        ? Math.round(Number(partialAmount) * 100)
        : 0;
  const remaining = Math.max(0, balance - payment);

  function close() {
    if (!locked.current) onClose();
  }

  async function next() {
    if (await form.trigger()) setStep(2);
  }

  async function confirm(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (locked.current) return;
    setError("");
    if (discountAmount > beforeDiscount) {
      setError("La remise ne peut pas dépasser le montant de la commande.");
      return;
    }
    if (paymentMode === "partial" && (payment <= 0 || payment >= balance)) {
      setError(
        "Saisissez un encaissement supérieur à zéro et inférieur au solde.",
      );
      return;
    }

    locked.current = true;
    try {
      await mutateAsync({
        items: items.map(({ thumbnail, ...item }) => ({
          ...item,
          bouquetImage: thumbnail,
        })),
        paymentAmount: payment / 100,
        paymentStatus:
          remaining === 0
            ? "PAID"
            : previouslyPaid + payment > 0
              ? "PARTIAL"
              : "PENDING",
        discountAmount: discountAmount / 100,
        paymentNotes: payment > 0 ? notes.trim() || undefined : undefined,
      });
      toast.success("Commande confirmée");
      onClose();
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "La commande n’a pas pu être confirmée.",
      );
    } finally {
      locked.current = false;
    }
  }

  return (
    <Dialog
      open
      onOpenChange={(open) => {
        if (!open) close();
      }}
    >
      <DialogContent
        restoreFocusTo={triggerRef}
        showCloseButton={false}
        className="max-h-[92dvh] overflow-y-auto bg-herbier-canvas p-5 sm:max-w-4xl sm:p-7"
      >
        <header className="flex items-start justify-between gap-3">
          <div>
            <DialogTitle className="text-2xl text-primary">
              Confirmer la précommande
            </DialogTitle>
            <DialogDescription>
              Étape {step} sur 2 ·{" "}
              {step === 1 ? "Choix des articles" : "Paiement"}
            </DialogDescription>
          </div>
          <Button
            type="button"
            variant="ghost"
            className="min-h-11 rounded-full"
            onClick={close}
            disabled={isPending}
          >
            Fermer
          </Button>
        </header>
        <ol className="grid grid-cols-2 gap-2 text-sm">
          {["Choix des articles", "Paiement"].map((label, index) => (
            <li
              key={label}
              aria-current={step === index + 1 ? "step" : undefined}
              className={`border-t-2 pt-2 ${step >= index + 1 ? "border-primary font-medium text-primary" : "border-border text-muted-foreground"}`}
            >
              {index + 1}. {label}
            </li>
          ))}
        </ol>
        <div className="grid min-w-0 gap-5 md:grid-cols-[minmax(0,1fr)_minmax(0,16rem)]">
          {step === 1 ? (
            <Step3Items
              watch={form.watch}
              setValue={form.setValue}
              errors={form.formState.errors}
              onBack={close}
              onNext={next}
              backLabel="Annuler"
              nextLabel="Continuer"
            />
          ) : (
            <form onSubmit={confirm} className="min-w-0 space-y-4">
              <fieldset disabled={isPending} className="grid gap-4">
                <legend className="sr-only">Paiement</legend>
                <label className="grid gap-1.5 font-medium">
                  Encaissement en espèces
                  <select
                    value={paymentMode}
                    onChange={(event) => setPaymentMode(event.target.value)}
                    className={inputClass}
                  >
                    <option value="none">Aucun nouvel encaissement</option>
                    <option value="partial">
                      Encaisser une partie du solde
                    </option>
                    <option value="full">Encaisser le solde</option>
                  </select>
                </label>
                {paymentMode === "partial" && (
                  <label className="grid gap-1.5 font-medium">
                    Montant encaissé (TND)
                    <input
                      type="number"
                      min="0.01"
                      step="0.01"
                      required
                      value={partialAmount}
                      onChange={(event) => setPartialAmount(event.target.value)}
                      className={inputClass}
                    />
                  </label>
                )}
                <div className="grid grid-cols-[minmax(0,1fr)_6rem] gap-2">
                  <label className="grid gap-1.5 font-medium">
                    Remise (facultatif)
                    <input
                      type="number"
                      min="0"
                      max={discountMode === "percent" ? 100 : undefined}
                      step="0.01"
                      value={discount}
                      onChange={(event) => setDiscount(event.target.value)}
                      className={inputClass}
                    />
                  </label>
                  <label className="grid gap-1.5 font-medium">
                    Unité
                    <select
                      value={discountMode}
                      onChange={(event) => {
                        setDiscountMode(event.target.value);
                        setDiscount("");
                      }}
                      className={inputClass}
                    >
                      <option value="amount">TND</option>
                      <option value="percent">%</option>
                    </select>
                  </label>
                </div>
                {payment > 0 && (
                  <label className="grid gap-1.5 font-medium">
                    Note d’encaissement (facultatif)
                    <input
                      value={notes}
                      onChange={(event) => setNotes(event.target.value)}
                      className={inputClass}
                    />
                  </label>
                )}
              </fieldset>
              {error && (
                <p role="alert" className="text-destructive">
                  {error}
                </p>
              )}
              <div className="flex flex-wrap justify-end gap-2 border-t pt-4">
                <Button
                  type="button"
                  variant="outline"
                  className="min-h-11 rounded-full"
                  disabled={isPending}
                  onClick={() => {
                    setError("");
                    setStep(1);
                  }}
                >
                  Retour
                </Button>
                <Button
                  type="submit"
                  className="min-h-11 rounded-full"
                  disabled={isPending}
                >
                  {isPending
                    ? "Confirmation en cours…"
                    : "Confirmer la commande"}
                </Button>
              </div>
            </form>
          )}
          <aside className="h-fit min-w-0 space-y-3 rounded-xl border bg-card p-4">
            <h3 className="font-heading text-lg text-primary">
              Précommande {order.orderNumber}
            </h3>
            <p className="break-words">{order.customerName}</p>
            <p className="text-muted-foreground">
              {order.deliveryType === "MAGASIN" ? "Retrait" : "Livraison"} ·{" "}
              {formatDate(order.deliveryDate.slice(0, 10) + "T12:00:00")}
            </p>
            <ul className="space-y-1">
              {items.map((item, index) => (
                <li
                  key={item.bouquetId ?? index}
                  className="flex justify-between gap-2"
                >
                  <span className="min-w-0 break-words">
                    {item.quantity} × {item.bouquetName}
                  </span>
                  <span className="shrink-0">
                    {formatPrice(item.unitPrice * item.quantity)}
                  </span>
                </li>
              ))}
            </ul>
            <dl className="space-y-1 border-t pt-3 tabular-nums">
              <div className="flex justify-between gap-2">
                <dt>Sous-total</dt>
                <dd>{formatPrice(subtotal / 100)}</dd>
              </div>
              <div className="flex justify-between gap-2">
                <dt>Livraison</dt>
                <dd>{formatPrice(delivery / 100)}</dd>
              </div>
              {discountAmount > 0 && (
                <div className="flex justify-between gap-2">
                  <dt>Remise</dt>
                  <dd>−{formatPrice(discountAmount / 100)}</dd>
                </div>
              )}
              <div className="flex justify-between gap-2 font-semibold">
                <dt>Nouveau total</dt>
                <dd>{formatPrice(total / 100)}</dd>
              </div>
              <div className="flex justify-between gap-2">
                <dt>Déjà encaissé</dt>
                <dd>{formatPrice(previouslyPaid / 100)}</dd>
              </div>
              {step === 2 && payment > 0 && (
                <div className="flex justify-between gap-2">
                  <dt>À encaisser</dt>
                  <dd>{formatPrice(payment / 100)}</dd>
                </div>
              )}
              <div className="flex justify-between gap-2 font-semibold text-primary">
                <dt>Reste à payer</dt>
                <dd>{formatPrice((step === 2 ? remaining : balance) / 100)}</dd>
              </div>
            </dl>
          </aside>
        </div>
      </DialogContent>
    </Dialog>
  );
}
