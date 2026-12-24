import { OrderStatus } from "@/types";

export const ORDER_STATUS_CONFIG: Record<
  OrderStatus,
  {
    label: string;
    color: string;
    bgColor: string;
    textColor: string;
    dotColor: string;
  }
> = {
  DRAFT: {
    label: "Pré-commande",
    color: "gray",
    bgColor: "bg-gray-100",
    textColor: "text-gray-800",
    dotColor: "bg-gray-400",
  },
  PENDING: {
    label: "En attente",
    color: "yellow",
    bgColor: "bg-yellow-100",
    textColor: "text-yellow-800",
    dotColor: "bg-yellow-400",
  },
  AWAITING_PAYMENT: {
    label: "Paiement attendu",
    color: "amber",
    bgColor: "bg-amber-100",
    textColor: "text-amber-900",
    dotColor: "bg-amber-500",
  },
  CONFIRMED: {
    label: "Confirmée",
    color: "blue",
    bgColor: "bg-blue-100",
    textColor: "text-blue-800",
    dotColor: "bg-blue-400",
  },
  PREPARING: {
    label: "En préparation",
    color: "purple",
    bgColor: "bg-purple-100",
    textColor: "text-purple-800",
    dotColor: "bg-purple-400",
  },
  READY: {
    label: "Prête à livrer",
    color: "orange",
    bgColor: "bg-orange-100",
    textColor: "text-orange-800",
    dotColor: "bg-orange-400",
  },
  DELIVERED: {
    label: "Livrée",
    color: "green",
    bgColor: "bg-green-100",
    textColor: "text-green-800",
    dotColor: "bg-green-500",
  },
  CANCELLED: {
    label: "Annulée",
    color: "red",
    bgColor: "bg-red-100",
    textColor: "text-red-800",
    dotColor: "bg-red-400",
  },
};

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
