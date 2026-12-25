import {
  CircleCheck, Clock, Contrast, Ban, TriangleAlert, RotateCcw,
  type LucideIcon,
} from "lucide-react";
import type { Tone } from "@/components/ui/badge";
import { PaymentStatus } from "@/types";

export const PAYMENT_STATUS_CONFIG: Record<
  PaymentStatus,
  { label: string; tone: Tone; icon: LucideIcon }
> = {
  PAID: { label: "Payé", tone: "green", icon: CircleCheck },
  PENDING: { label: "En attente", tone: "ochre", icon: Clock },
  PARTIAL: { label: "Acompte", tone: "blue", icon: Contrast },
  CANCELLED: { label: "Annulé", tone: "mauve", icon: Ban },
  FAILED: { label: "Échoué", tone: "red", icon: TriangleAlert },
  REFUNDED: { label: "Remboursé", tone: "mauve", icon: RotateCcw },
};

export const STATUS_ORDER: PaymentStatus[] = [
  "PAID",
  "PENDING",
  "PARTIAL",
  "CANCELLED",
  "FAILED",
  "REFUNDED",
];
