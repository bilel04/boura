import type { OrderStatus } from "@/types";
import {
  BookCheck,
  CheckCircle,
  CircleX,
  ClipboardClock,
  Clock12,
  PackageCheck,
  type LucideIcon,
} from "lucide-react";

interface StatusBadgeProps {
  status: OrderStatus;
}

const STATUS_CONFIG: Record<
  OrderStatus,
  { label: string; className: string; icon: LucideIcon }
> = {
  PENDING: {
    label: "En attente",
    className: "bg-secondary-container text-on-secondary-container",
    icon: ClipboardClock,
  },
  CONFIRMED: {
    label: "Confirmée",
    className: "bg-primary-fixed text-primary",
    icon: CheckCircle,
  },
  PREPARING: {
    label: "En préparation",
    className: "bg-tertiary-fixed text-tertiary",
    icon: Clock12,
  },
  READY: {
    label: "Prête",
    className: "bg-primary-fixed-dim text-primary",
    icon: BookCheck,
  },
  DELIVERED: {
    label: "Livrée",
    className: "bg-primary-container text-on-primary-container",
    icon: PackageCheck,
  },
  CANCELLED: {
    label: "Annulée",
    className: "bg-error-container text-on-error-container",
    icon: CircleX,
  },
};

export function StatusBadge({ status }: StatusBadgeProps) {
  const config = STATUS_CONFIG[status];

  return (
    <span
      className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-medium ${config.className}`}
    >
      <config.icon className="w-3 h-3" />
      {config.label}
    </span>
  );
}
