import { PaymentStatus } from "@/types";

export const PAYMENT_STATUS_CONFIG: Record<
  PaymentStatus,
  {
    label: string;
    color: string;
    bgColor: string;
    textColor: string;
    dotColor: string;
  }
> = {
  PAID: {
    label: "Payé",
    color: "blue",
    bgColor: "bg-blue-100",
    textColor: "text-blue-800",
    dotColor: "bg-blue-400",
  },
  PENDING: {
    label: "En attente",
    color: "yellow",
    bgColor: "bg-yellow-100",
    textColor: "text-yellow-800",
    dotColor: "bg-yellow-400",
  },
  PARTIAL: {
    label: "Partielle/Acompte",
    color: "gray",
    bgColor: "bg-gray-100",
    textColor: "text-gray-800",
    dotColor: "bg-gray-400",
  },
  CANCELLED: {
    label: "Annulée",
    color: "red",
    bgColor: "bg-red-100",
    textColor: "text-red-800",
    dotColor: "bg-red-400",
  },
  FAILED: {
    label: "Echouée",
    color: "orange",
    bgColor: "bg-orange-100",
    textColor: "text-orange-800",
    dotColor: "bg-orange-400",
  },
  REFUNDED: {
    label: "Remboursée",
    color: "green",
    bgColor: "bg-green-100",
    textColor: "text-green-800",
    dotColor: "bg-green-500",
  },
};

export const STATUS_ORDER: PaymentStatus[] = [
  "PAID",
  "PENDING",
  "PARTIAL",
  "CANCELLED",
  "FAILED",
  "REFUNDED",
];
