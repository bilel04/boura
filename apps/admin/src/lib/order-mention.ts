import { formatPrice } from "@/lib/format";
import type { Order } from "@/types";

const ORIGINS: Partial<Record<Order["orderSource"], string>> = {
  FACEBOOK: "Demande Facebook à confirmer",
  INSTAGRAM: "Demande Instagram à confirmer",
};

/** Ce qui distingue une demande à confirmer d'une vente déjà encaissée. */
export function orderMention(order: Order): string | null {
  if (order.status === "DRAFT") {
    if (order.paidAmount > 0) return "Réservation à confirmer";
    return ORIGINS[order.orderSource] ?? "Demande à confirmer";
  }
  if (order.orderSource === "MAGASIN" && order.paymentStatus === "PAID" && order.status !== "CANCELLED") {
    return `Vente encaissée · ${formatPrice(order.finalAmount)}`;
  }
  return null;
}

/** L'acompte se lit en toutes lettres à côté de son badge. */
export const depositLabel = (order: Order) =>
  order.paymentStatus === "PARTIAL" ? `${formatPrice(order.paidAmount)} encaissés` : null;
