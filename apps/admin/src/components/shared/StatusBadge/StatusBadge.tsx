import type { OrderStatus } from "@/types";

interface StatusBadgeProps {
  status: OrderStatus;
}

const STATUS_CONFIG: Record<
  OrderStatus,
  { label: string; className: string; icon: string }
> = {
  PENDING: {
    label: "En attente",
    className: "bg-secondary-container text-on-secondary-container",
    icon: "schedule",
  },
  CONFIRMED: {
    label: "Confirmée",
    className: "bg-primary-fixed text-primary",
    icon: "check_circle",
  },
  PREPARING: {
    label: "En préparation",
    className: "bg-tertiary-fixed text-tertiary",
    icon: "garden_cart",
  },
  READY: {
    label: "Prête",
    className: "bg-primary-fixed-dim text-primary",
    icon: "inventory_2",
  },
  DELIVERED: {
    label: "Livrée",
    className: "bg-primary-container text-on-primary-container",
    icon: "local_shipping",
  },
  CANCELLED: {
    label: "Annulée",
    className: "bg-error-container text-on-error-container",
    icon: "cancel",
  },
};

export function StatusBadge({ status }: StatusBadgeProps) {
  const config = STATUS_CONFIG[status];

  return (
    <span
      className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-medium ${config.className}`}
    >
      <span className="material-symbols-outlined text-sm leading-none">
        {config.icon}
      </span>
      {config.label}
    </span>
  );
}
