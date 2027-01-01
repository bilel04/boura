"use client";

import { FieldError } from "@/components/shared/FieldError";

import { Button } from "@/components/ui/button";
import { ApiError } from "@/lib/api/axios";
import { STATUS_TRANSITIONS } from "@/lib/order-status.config";
import { useUpdateOrderStatus } from "@/queries/orders";
import type { Order, OrderStatus } from "@/types";
import { ArrowRight, Package, Phone } from "lucide-react";
import Link from "next/link";
import { useRef, useState, type ReactNode } from "react";
import { toast } from "sonner";
import { awaitsMandate } from "./OrderTransfers";

const actionLabel: Partial<Record<OrderStatus, string>> = {
  CONFIRMED: "Confirmer la commande",
  PREPARING: "Passer en préparation",
  READY: "Marquer prête à livrer",
  DELIVERED: "Marquer comme livrée",
};

/** Le geste attendu maintenant, ou rien quand la commande est close. */
export function nextAction(order: Order): string | null {
  if (order.status === "DRAFT") return "Choisir les articles et confirmer";
  const next = STATUS_TRANSITIONS[order.status].find((status) => status !== "CANCELLED");
  if (!next) return null;
  if (awaitsMandate(order)) return "Encaisser le mandat";
  const pickup: Partial<Record<OrderStatus, string>> = order.deliveryType === "MAGASIN"
    ? { READY: "Marquer prête à retirer", DELIVERED: "Marquer comme retirée" }
    : {};
  return pickup[next] ?? actionLabel[next] ?? null;
}

export function OrderStatusActions({ order, children }: {
  readonly order: Order;
  /** Les autres gestes de la même rangée. */
  readonly children?: ReactNode;
}) {
  const mutation = useUpdateOrderStatus(order.id);
  const [error, setError] = useState("");
  const [statusNotes, setStatusNotes] = useState("");
  const locked = useRef(false);
  const available = STATUS_TRANSITIONS[order.status];
  const next = available.find((status) => status !== "CANCELLED");
  // Un mandat attendu : encaisser est l'action principale, confirmer sans argent l'exception
  const mandate = awaitsMandate(order);
  // En boutique, le client vient chercher : rien n'est livré
  const pickupLabel: Partial<Record<OrderStatus, string>> = order.deliveryType === "MAGASIN"
    ? { READY: "Marquer prête à retirer", DELIVERED: "Marquer comme retirée" }
    : {};
  const phone = order.customerPhone?.replace(/[^+0-9]/g, "") ?? "";

  async function changeStatus(status: OrderStatus) {
    if (locked.current || !available.includes(status)) return;
    locked.current = true;
    setError("");
    try {
      await mutation.mutateAsync({ status, notes: statusNotes.trim() || undefined });
      setStatusNotes("");
      toast.success("Statut de la commande mis à jour");
    } catch (cause) {
      setError(
        cause instanceof ApiError && cause.statusCode >= 400 && cause.statusCode < 500
          ? cause.message
          : "Le changement n’a pas pu être confirmé. Actualisez la fiche avant de réessayer.",
      );
    } finally {
      locked.current = false;
    }
  }

  const action = nextAction(order);

  return (
    <>
      {action && (
        <p className="mt-3 text-sm text-muted-foreground">
          Prochaine action
          <span className="block text-base font-semibold text-foreground">{action}</span>
        </p>
      )}
      <div className="mt-2 grid gap-2 sm:flex sm:flex-wrap">
        {order.status === "DRAFT" ? (
          <Button asChild>
            <Link href={`/orders/${encodeURIComponent(order.id)}/confirm`}>
              <Package aria-hidden className="size-4" /> Choisir les articles et confirmer
            </Link>
          </Button>
        ) : (
          next && (
            <Button
              type="button"
              variant={mandate ? "link" : "default"}
              className={mandate ? "order-last underline" : undefined}
              disabled={mutation.isPending}
              onClick={() => void changeStatus(next)}
            >
              {mandate
                ? "Confirmer sans paiement"
                : pickupLabel[next] ?? actionLabel[next]}
              {!mandate && <ArrowRight aria-hidden className="size-4" />}
            </Button>
          )
        )}
        {/[0-9]/.test(phone) && (
          <Button asChild variant="outline">
            <a href={`tel:${phone}`}>
              <Phone aria-hidden className="size-4" /> Appeler {order.customerPhone}
            </a>
          </Button>
        )}
        {children}
      </div>
      {next && order.status !== "DRAFT" && (
        <details className="mt-1">
          <summary className="flex min-h-11 cursor-pointer items-center text-sm text-primary underline">Ajouter une note</summary>
          <label className="grid gap-1.5 text-sm font-medium">
            Note du changement de statut (facultatif)
            <textarea
              rows={2}
              maxLength={500}
              value={statusNotes}
              onChange={(event) => setStatusNotes(event.target.value)}
              disabled={mutation.isPending}
              className="w-full rounded-lg border border-input bg-card px-3 py-2"
            />
          </label>
        </details>
      )}
      {error && <FieldError className="mt-2">{error}</FieldError>}
    </>
  );
}
