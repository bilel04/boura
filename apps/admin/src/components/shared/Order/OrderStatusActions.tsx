"use client";

import { ShopSelect } from "@/components/shared/ShopSelect";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogTitle,
} from "@/components/ui/dialog";
import { ApiError } from "@/lib/api/axios";
import { STATUS_TRANSITIONS } from "@/lib/order-status.config";
import { useUpdateOrderStatus } from "@/queries/orders";
import type { Order, OrderStatus, Shop } from "@/types";
import { ArrowRight, Package } from "lucide-react";
import Link from "next/link";
import { useRef, useState } from "react";
import { toast } from "sonner";
import { formatPrice } from "@/lib/format";
import { refundableCents } from "./OrderRefunds";

const actionLabel: Partial<Record<OrderStatus, string>> = {
  CONFIRMED: "Confirmer la commande",
  PREPARING: "Passer en préparation",
  READY: "Marquer prête à livrer",
  DELIVERED: "Marquer comme livrée",
};

export function OrderStatusActions({ order }: { readonly order: Order }) {
  const mutation = useUpdateOrderStatus(order.id);
  const [confirmCancel, setConfirmCancel] = useState(false);
  const [error, setError] = useState("");
  const [statusNotes, setStatusNotes] = useState("");
  const [cancellationNotes, setCancellationNotes] = useState("");
  const [stockDisposition, setStockDisposition] = useState<"RETURN" | "LOSS">();
  const [refundChoice, setRefundChoice] = useState<"NOW" | "LATER" | "NONE">();
  const [refundReason, setRefundReason] = useState("");
  const [refundHandedTo, setRefundHandedTo] = useState("");
  const [refundShop, setRefundShop] = useState<Shop>(order.shop);
  const locked = useRef(false);
  const cancelTrigger = useRef<HTMLButtonElement>(null);
  const available = STATUS_TRANSITIONS[order.status];
  const next = available.find((status) => status !== "CANCELLED");

  if (available.length === 0) return null;

  // Une fois la préparation commencée, rien n'est supposé : l'admin choisit
  const needsStockChoice =
    order.status === "PREPARING" || order.status === "READY";
  // De l'argent a été reçu : son sort se décide, sans choix par défaut
  const owed = refundableCents(order);
  const refundIncomplete = owed > 0 && (!refundChoice || !refundReason.trim());

  function closeCancellation() {
    if (locked.current) return;
    setConfirmCancel(false);
    setCancellationNotes("");
    setStockDisposition(undefined);
    setRefundChoice(undefined);
    setRefundReason("");
    setRefundHandedTo("");
    setRefundShop(order.shop);
    setError("");
  }

  async function changeStatus(status: OrderStatus, note: string) {
    if (locked.current || !available.includes(status)) return;
    locked.current = true;
    setError("");
    try {
      const notes = note.trim();
      await mutation.mutateAsync({
        status,
        notes: notes || undefined,
        stockDisposition:
          status === "CANCELLED" && needsStockChoice
            ? stockDisposition
            : undefined,
        refundChoice: status === "CANCELLED" && owed > 0 ? refundChoice : undefined,
        refundReason:
          status === "CANCELLED" && owed > 0 ? refundReason.trim() : undefined,
        refundAmount: status === "CANCELLED" && owed > 0 ? owed / 100 : undefined,
        refundShop:
          status === "CANCELLED" && owed > 0 && refundChoice === "NOW" ? refundShop : undefined,
        refundHandedTo:
          status === "CANCELLED" && owed > 0 && refundChoice === "NOW"
            ? refundHandedTo.trim() || undefined
            : undefined,
      });
      setConfirmCancel(false);
      setStatusNotes("");
      setCancellationNotes("");
      toast.success(
        status === "CANCELLED"
          ? "Commande annulée"
          : "Statut de la commande mis à jour",
      );
    } catch (cause) {
      setError(
        cause instanceof ApiError &&
          cause.statusCode >= 400 &&
          cause.statusCode < 500
          ? cause.message
          : "Le changement n’a pas pu être confirmé. Actualisez la fiche avant de réessayer.",
      );
    } finally {
      locked.current = false;
    }
  }

  return (
    <>
      {next && order.status !== "DRAFT" && (
        <label className="mt-3 grid gap-1.5 text-sm font-medium">
          Note du changement de statut (facultatif)
          <textarea
            rows={2}
            maxLength={500}
            value={statusNotes}
            onChange={(event) => setStatusNotes(event.target.value)}
            disabled={mutation.isPending}
            className="w-full rounded-lg border border-herbier-field bg-background px-3 py-2"
          />
        </label>
      )}
      <div className="mt-3 grid gap-2 border-t pt-3 sm:flex sm:flex-wrap sm:justify-end">
        {available.includes("CANCELLED") && (
          <Button
            ref={cancelTrigger}
            type="button"
            variant="outline"
            className="order-last min-h-11 rounded-full border-destructive text-destructive sm:order-none"
            onClick={() => {
              setError("");
              setConfirmCancel(true);
            }}
            disabled={mutation.isPending}
          >
            Annuler la commande
          </Button>
        )}
        {order.status === "DRAFT" ? (
          <Button asChild className="min-h-11 rounded-full">
            <Link href={`/orders/${encodeURIComponent(order.id)}/confirm`}>
              <Package aria-hidden className="size-4" /> Choisir les articles et
              confirmer
            </Link>
          </Button>
        ) : (
          next && (
            <Button
              type="button"
              className="min-h-11 rounded-full"
              disabled={mutation.isPending}
              onClick={() => void changeStatus(next, statusNotes)}
            >
              {actionLabel[next]} <ArrowRight aria-hidden className="size-4" />
            </Button>
          )
        )}
      </div>
      {!confirmCancel && error && (
        <p role="alert" className="mt-2 text-sm text-destructive">
          {error}
        </p>
      )}
      {confirmCancel && (
        <Dialog
          open
          onOpenChange={(open) => {
            if (!open) closeCancellation();
          }}
        >
          <DialogContent
            restoreFocusTo={cancelTrigger}
            showCloseButton={false}
            className="max-h-[92dvh] overflow-y-auto bg-herbier-canvas p-5 sm:max-w-md"
          >
            <DialogTitle className="font-heading text-xl text-primary">
              Annuler la commande
            </DialogTitle>
            <DialogDescription>
              Confirmez l’annulation de la commande {order.orderNumber}.
            </DialogDescription>
            {needsStockChoice && (
              <fieldset
                className="grid gap-1 text-sm"
                disabled={mutation.isPending}
              >
                <legend className="mb-1 font-medium">
                  La préparation a commencé. Que deviennent les fleurs ?
                </legend>
                {(
                  [
                    ["RETURN", "Remettre en stock"],
                    ["LOSS", "Perte"],
                  ] as const
                ).map(([value, label]) => (
                  <label key={value} className="flex min-h-11 items-center gap-2">
                    <input
                      type="radio"
                      name="stockDisposition"
                      value={value}
                      checked={stockDisposition === value}
                      onChange={() => setStockDisposition(value)}
                    />
                    {label}
                  </label>
                ))}
              </fieldset>
            )}
            {owed > 0 && (
              <fieldset
                className="grid gap-1 text-sm"
                disabled={mutation.isPending}
              >
                <legend className="mb-1 font-medium">
                  {formatPrice(owed / 100)} ont été encaissés. Que devient
                  l’argent ?
                </legend>
                {(
                  [
                    ["NOW", "Rendu maintenant, en espèces"],
                    ["LATER", "À rembourser plus tard"],
                    ["NONE", "Pas de remboursement"],
                  ] as const
                ).map(([value, label]) => (
                  <label key={value} className="flex min-h-11 items-center gap-2">
                    <input
                      type="radio"
                      name="refundChoice"
                      value={value}
                      checked={refundChoice === value}
                      onChange={() => setRefundChoice(value)}
                    />
                    {label}
                  </label>
                ))}
                {refundChoice === "NOW" && (
                  <ShopSelect label="Caisse qui rend l’argent" value={refundShop} onChange={setRefundShop} />
                )}
                {refundChoice === "NOW" && (
                  <label className="mb-2 grid gap-1.5 font-medium">
                    Remis à, si ce n’est pas l’acheteur (facultatif)
                    <input
                      className="min-h-11 w-full rounded-lg border border-herbier-field bg-background px-3 py-2"
                      maxLength={120}
                      value={refundHandedTo}
                      onChange={(event) => setRefundHandedTo(event.target.value)}
                    />
                  </label>
                )}
                <label className="grid gap-1.5 font-medium">
                  Motif
                  <input
                    className="min-h-11 w-full rounded-lg border border-herbier-field bg-background px-3 py-2"
                    maxLength={500}
                    value={refundReason}
                    onChange={(event) => setRefundReason(event.target.value)}
                  />
                </label>
              </fieldset>
            )}
            <label className="grid gap-1.5 text-sm font-medium">
              Note d’annulation (facultatif)
              <textarea
                rows={2}
                maxLength={500}
                value={cancellationNotes}
                onChange={(event) => setCancellationNotes(event.target.value)}
                disabled={mutation.isPending}
                className="w-full rounded-lg border border-herbier-field bg-background px-3 py-2"
              />
            </label>
            {error && (
              <p role="alert" className="text-sm text-destructive">
                {error}
              </p>
            )}
            <div className="flex flex-wrap justify-end gap-2">
              <Button
                type="button"
                variant="outline"
                className="min-h-11 rounded-full"
                onClick={closeCancellation}
                disabled={mutation.isPending}
              >
                Conserver la commande
              </Button>
              <Button
                type="button"
                variant="destructive"
                className="min-h-11 rounded-full"
                disabled={
                  mutation.isPending ||
                  (needsStockChoice && !stockDisposition) ||
                  refundIncomplete
                }
                onClick={() => void changeStatus("CANCELLED", cancellationNotes)}
              >
                {mutation.isPending ? "Annulation…" : "Confirmer l’annulation"}
              </Button>
            </div>
          </DialogContent>
        </Dialog>
      )}
    </>
  );
}
