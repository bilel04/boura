"use client";

import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogTitle,
} from "@/components/ui/dialog";
import { formatPrice } from "@/lib/format";
import { useApplyDiscount } from "@/queries/payments";
import type { Order } from "@/types";
import { useRef, useState } from "react";
import type { FormEvent } from "react";
import { toast } from "sonner";

export function ApplyDiscountModal({
  order,
  open,
  onClose,
}: {
  order: Order;
  open: boolean;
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
    <Dialog
      open={open}
      onOpenChange={(open) => {
        if (!open) close();
      }}
    >
      <DialogContent
        showCloseButton={false}
        className="max-h-[92dvh] overflow-y-auto bg-herbier-canvas p-5 sm:max-w-md"
      >
        <div className="space-y-2">
          <DialogTitle className="text-2xl text-primary">
            Appliquer une remise
          </DialogTitle>
          <DialogDescription>Commande {order.orderNumber}</DialogDescription>
        </div>
        <form onSubmit={submit} className="grid gap-4">
          <fieldset disabled={isPending} className="grid gap-3">
            <legend className="sr-only">Remise sur les articles</legend>
            <div className="grid grid-cols-[minmax(0,1fr)_6rem] gap-2">
              <label className="grid gap-1.5 font-medium">
                Valeur de la remise
                <input
                  className={inputClass}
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
                Unité
                <select
                  className={inputClass}
                  value={unit}
                  onChange={(event) => {
                    setUnit(event.target.value);
                    setValue("");
                    setError("");
                  }}
                >
                  <option value="TND">TND</option>
                  <option value="%">%</option>
                </select>
              </label>
            </div>
            <label className="grid gap-1.5 font-medium">
              Motif (facultatif)
              <input
                className={inputClass}
                value={notes}
                onChange={(event) => setNotes(event.target.value)}
              />
            </label>
          </fieldset>
          <dl className="space-y-2 rounded-lg border bg-card p-3 tabular-nums">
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
          <div className="flex flex-wrap justify-end gap-2">
            <Button
              type="button"
              variant="outline"
              className="min-h-11 rounded-full"
              onClick={close}
              disabled={isPending}
            >
              Fermer
            </Button>
            <Button
              type="submit"
              className="min-h-11 rounded-full"
              disabled={isPending || exceedsBalance || exceedsItems}
            >
              {isPending ? "Application…" : "Appliquer la remise"}
            </Button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  );
}
