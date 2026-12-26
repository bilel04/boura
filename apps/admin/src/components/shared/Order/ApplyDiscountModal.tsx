"use client";

import { Button } from "@/components/ui/button";
import { DISCOUNT_BEYOND_ITEMS, discountCents } from "@/lib/discount";
import { formatPrice } from "@/lib/format";
import { useApplyDiscount } from "@/queries/payments";
import type { Order } from "@/types";
import { useRef, useState } from "react";
import type { FormEvent, RefObject } from "react";
import { toast } from "sonner";
import { FormSheet } from "@/components/shared/FormSheet";
import { OrderChoice } from "./OrderChoice";

export function ApplyDiscountModal({
  order,
  open,
  triggerRef,
  onClose,
}: {
  order: Order;
  open: boolean;
  triggerRef: RefObject<HTMLButtonElement | null>;
  onClose: () => void;
}) {
  const [unit, setUnit] = useState("TND");
  const [value, setValue] = useState(
    String(order.discountAmount || ""),
  );
  const [notes, setNotes] = useState(order.discountNotes ?? "");
  const [error, setError] = useState("");
  const locked = useRef(false);
  const { mutateAsync, isPending } = useApplyDiscount(order.id);

  const items = Math.max(
    0,
    Math.round((order.totalAmount - (order.deliveryPrice ?? 0)) * 100),
  );
  const base = Math.round(
    (order.finalAmount + order.discountAmount) * 100,
  );
  const paid = Math.round(order.paidAmount * 100);
  const discount = discountCents(unit, value, items);
  const exceedsBalance = discount > Math.max(0, base - paid);
  // La base a déjà perdu les remises accordées à l'encaissement : la livraison reste due
  const delivery = Math.round((order.deliveryPrice ?? 0) * 100);
  const atPayment = Math.max(0, items + delivery - base);
  const exceedsItems = discount > Math.max(0, base - delivery);
  const finalAmount = Math.max(0, base - discount);
  const inputClass =
    "min-h-11 w-full rounded-lg border border-input bg-card px-3 py-2";

  function close() {
    if (!locked.current) onClose();
  }

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (locked.current || exceedsBalance || exceedsItems) return;
    locked.current = true;
    setError("");
    try {
      await mutateAsync({
        discountAmount: discount / 100,
        discountNotes: notes.trim() || undefined,
      });
      toast.success("Remise appliquée");
      onClose();
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "La remise n’a pas pu être appliquée.",
      );
    } finally {
      locked.current = false;
    }
  }

  return (
    <FormSheet
      title="Appliquer une remise"
      description={`Commande ${order.orderNumber}`}
      open={open}
      pending={isPending}
      triggerRef={triggerRef}
      onClose={close}
      onSubmit={submit}
      footer={
        <Button
          type="submit"
          className="min-h-11 w-full rounded-full sm:w-auto"
          disabled={isPending || exceedsBalance || exceedsItems}
        >
          {isPending ? "Application…" : "Appliquer la remise"}
        </Button>
      }
    >
      <fieldset disabled={isPending} className="grid gap-3">
        <legend className="sr-only">Remise sur les articles</legend>
        <fieldset className="grid min-w-0 grid-cols-2 gap-1 rounded-xl bg-segment p-1">
          <legend className="sr-only">Unité de la remise</legend>
          {["%", "TND"].map((option) => (
            <OrderChoice key={option} label={option} selected={unit === option}>
              <input
                type="radio"
                name="discount-unit"
                className="peer sr-only"
                checked={unit === option}
                onChange={() => {
                  setUnit(option);
                  setValue("");
                  setError("");
                }}
              />
            </OrderChoice>
          ))}
        </fieldset>
        <label className="grid gap-1.5 font-medium">
          Valeur de la remise
          <input
            className={`${inputClass} aria-invalid:border-destructive`}
            aria-invalid={exceedsBalance || exceedsItems}
            required
            type="number"
            min={order.discountAmount > 0 ? 0 : 0.01}
            max={unit === "%" ? 100 : undefined}
            step="0.01"
            value={value}
            onChange={(event) => {
              setValue(event.target.value);
              setError("");
            }}
          />
        </label>
        <label className="grid gap-1.5 font-medium">
          Motif (facultatif)
          <input
            className={inputClass}
            value={notes}
            onChange={(event) => setNotes(event.target.value)}
          />
        </label>
      </fieldset>
      <dl className="space-y-2 rounded-lg border border-dashed border-herbier-field bg-card p-3 tabular-nums">
        <div className="flex justify-between gap-2">
          <dt>Remise sur les articles</dt>
          <dd>−{formatPrice(discount / 100)}</dd>
        </div>
        <div className="flex justify-between gap-2">
          <dt>Nouveau total</dt>
          <dd>{formatPrice(finalAmount / 100)}</dd>
        </div>
        <div className="flex justify-between gap-2 font-semibold text-primary">
          <dt>Nouveau reste à payer</dt>
          <dd>{formatPrice(Math.max(0, finalAmount - paid) / 100)}</dd>
        </div>
      </dl>
      {(exceedsBalance || exceedsItems || error) && (
        <p role="alert" className="text-destructive">
          {exceedsBalance
            ? "La remise dépasse le reste à payer."
            : exceedsItems
              ? atPayment > 0
                ? `La remise dépasse les articles : ${formatPrice(atPayment / 100)} déjà remis à l’encaissement.`
                : DISCOUNT_BEYOND_ITEMS
              : error}
        </p>
      )}
    </FormSheet>
  );
}
