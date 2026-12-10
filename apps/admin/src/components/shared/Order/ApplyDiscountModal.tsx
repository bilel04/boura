"use client";

import { Button } from "@/components/ui/button";
import { formatPrice } from "@/lib/format";
import { useApplyDiscount } from "@/queries/payments";
import type { Order } from "@/types";
import { useRef, useState } from "react";
import type { FormEvent, RefObject } from "react";
import { toast } from "sonner";
import { PaymentSheet } from "./PaymentSheet";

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
    String(Number(order.discountAmount) || ""),
  );
  const [notes, setNotes] = useState(order.discountNotes ?? "");
  const [error, setError] = useState("");
  const locked = useRef(false);
  const { mutateAsync, isPending } = useApplyDiscount(order.id);

  // Les commandes du site stockent les articles seuls dans totalAmount.
  const webOrder = order.orderSource === "APP" && !order.createdBy;
  const items = Math.max(
    0,
    Math.round(
      (Number(order.totalAmount) -
        (webOrder ? 0 : Number(order.deliveryPrice ?? 0))) *
        100,
    ),
  );
  const base = Math.round(
    (Number(order.finalAmount) + Number(order.discountAmount)) * 100,
  );
  const paid = Math.round(Number(order.paidAmount) * 100);
  const discount =
    unit === "%"
      ? Math.round((items * Number(value)) / 100)
      : Math.round(Number(value) * 100);
  const exceedsBalance = discount > Math.max(0, base - paid);
  const exceedsItems = discount > items;
  const finalAmount = Math.max(0, base - discount);
  const inputClass =
    "min-h-11 w-full rounded-lg border border-herbier-field bg-background px-3 py-2";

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
    <PaymentSheet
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
        <fieldset className="grid min-w-0 grid-cols-2 gap-1 rounded-xl bg-secondary-fixed p-1">
          <legend className="sr-only">Unité de la remise</legend>
          {["%", "TND"].map((option) => (
            <label key={option} className="block min-w-0">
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
              <span className="grid min-h-11 cursor-pointer place-items-center rounded-lg border border-transparent px-2 font-medium peer-checked:border-primary peer-checked:bg-card peer-checked:text-primary peer-focus-visible:outline-2 peer-focus-visible:outline-offset-2 peer-focus-visible:outline-ring">
                {option}
              </span>
            </label>
          ))}
        </fieldset>
        <label className="grid gap-1.5 font-medium">
          Valeur de la remise
          <input
            className={`${inputClass} aria-invalid:border-destructive`}
            aria-invalid={exceedsBalance || exceedsItems}
            required
            type="number"
            min={Number(order.discountAmount) > 0 ? 0 : 0.01}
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
              ? "La remise dépasse le montant des articles."
              : error}
        </p>
      )}
    </PaymentSheet>
  );
}
