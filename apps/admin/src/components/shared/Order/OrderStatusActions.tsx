"use client";

import { Button } from "@/components/ui/button";
import { ApiError } from "@/lib/api/axios";
import { STATUS_TRANSITIONS } from "@/lib/order-status.config";
import { useUpdateOrderStatus } from "@/queries/orders";
import type { Order, OrderStatus } from "@/types";
import { ArrowRight, Package, Phone } from "lucide-react";
import Link from "next/link";
import { useRef, useState } from "react";
import { toast } from "sonner";
import { RecordPaymentDialog } from "./OrderPaymentsPanel";

const actionLabel: Partial<Record<OrderStatus, string>> = {
  CONFIRMED: "Confirmer la commande",
  PREPARING: "Passer en préparation",
  READY: "Marquer prête à livrer",
  DELIVERED: "Marquer comme livrée",
};

export function OrderStatusActions({ order }: { readonly order: Order }) {
  const mutation = useUpdateOrderStatus(order.id);
  const [error, setError] = useState("");
  const [statusNotes, setStatusNotes] = useState("");
  const [paying, setPaying] = useState(false);
  const locked = useRef(false);
  const payTrigger = useRef<HTMLButtonElement>(null);
  const available = STATUS_TRANSITIONS[order.status];
  const next = available.find((status) => status !== "CANCELLED");
  // Un mandat attendu : encaisser est l'action principale, confirmer sans argent l'exception
  const mandate = order.status === "AWAITING_PAYMENT" && order.paymentChoice === "MONEY_TRANSFER";
  const remaining = Math.round((order.finalAmount - order.paidAmount) * 100);
  const canPay = !["DRAFT", "CANCELLED"].includes(order.status) && remaining > 0 && !mandate;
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

  return (
    <>
      <div className="mt-3 grid gap-2 sm:flex sm:flex-wrap">
        {order.status === "DRAFT" ? (
          <Button asChild className="min-h-11 rounded-full">
            <Link href={`/orders/${encodeURIComponent(order.id)}/confirm`}>
              <Package aria-hidden className="size-4" /> Choisir les articles et confirmer
            </Link>
          </Button>
        ) : (
          next && (
            <Button
              type="button"
              variant={mandate ? "link" : "default"}
              className={mandate ? "order-last min-h-11 underline" : "min-h-11 rounded-full"}
              disabled={mutation.isPending}
              onClick={() => void changeStatus(next)}
            >
              {mandate ? "Confirmer sans paiement" : actionLabel[next]}
              {!mandate && <ArrowRight aria-hidden className="size-4" />}
            </Button>
          )
        )}
        {canPay && (
          <Button ref={payTrigger} type="button" variant="outline" className="min-h-11 rounded-full" onClick={() => setPaying(true)}>
            Encaisser
          </Button>
        )}
        {/[0-9]/.test(phone) && (
          <Button asChild variant="outline" className="min-h-11 rounded-full border-primary text-primary">
            <a href={`tel:${phone}`}>
              <Phone aria-hidden className="size-4" /> Appeler {order.customerPhone}
            </a>
          </Button>
        )}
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
              className="w-full rounded-lg border border-herbier-field bg-background px-3 py-2"
            />
          </label>
        </details>
      )}
      {error && <p role="alert" className="mt-2 text-sm text-destructive">{error}</p>}
      {paying && (
        <RecordPaymentDialog order={order} kind="payment" triggerRef={payTrigger} onClose={() => setPaying(false)} />
      )}
    </>
  );
}
