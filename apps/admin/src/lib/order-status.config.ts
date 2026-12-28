import {
  CalendarClock, Clock, Wallet, CircleCheck, Scissors, PackageCheck, CheckCheck, CircleX,
  type LucideIcon,
} from "lucide-react";
import type { Tone } from "@/components/ui/badge";
import { Order, OrderStatus } from "@/types";

export const ORDER_STATUS_CONFIG: Record<
  OrderStatus,
  { label: string; tone: Tone; icon: LucideIcon }
> = {
  DRAFT: { label: "Pré-commande", tone: "mauve", icon: CalendarClock },
  PENDING: { label: "En attente", tone: "ochre", icon: Clock },
  AWAITING_PAYMENT: { label: "Paiement attendu", tone: "ochre", icon: Wallet },
  CONFIRMED: { label: "Confirmée", tone: "blue", icon: CircleCheck },
  PREPARING: { label: "En préparation", tone: "violet", icon: Scissors },
  READY: { label: "Prête à livrer", tone: "teal", icon: PackageCheck },
  DELIVERED: { label: "Livrée", tone: "green", icon: CheckCheck },
  CANCELLED: { label: "Annulée", tone: "red", icon: CircleX },
};

/** En boutique, le client vient chercher : rien n’est « à livrer » ni « livré ». */
const PICKUP_LABELS: Partial<Record<OrderStatus, string>> = { READY: "Prête à retirer", DELIVERED: "Retirée" };

export function orderStatusLabel(status: OrderStatus, deliveryType?: Order["deliveryType"]) {
  return (deliveryType === "MAGASIN" ? PICKUP_LABELS[status] : undefined) ?? ORDER_STATUS_CONFIG[status].label;
}

// Which statuses can transition from a given status
export const STATUS_TRANSITIONS: Record<OrderStatus, OrderStatus[]> = {
  DRAFT: ["CONFIRMED", "CANCELLED"],
  PENDING: ["CONFIRMED", "CANCELLED"],
  AWAITING_PAYMENT: ["CONFIRMED", "CANCELLED"],
  CONFIRMED: ["PREPARING", "CANCELLED"],
  PREPARING: ["READY", "CANCELLED"],
  READY: ["DELIVERED", "CANCELLED"],
  DELIVERED: [],
  CANCELLED: [],
};

export const STATUS_ORDER: OrderStatus[] = [
  "DRAFT",
  "PENDING",
  "AWAITING_PAYMENT",
  "CONFIRMED",
  "PREPARING",
  "READY",
  "DELIVERED",
];
