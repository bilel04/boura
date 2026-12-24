import { FilePenLine, Clock, CircleCheck, Flower2, PackageCheck, Truck, CircleX, Wallet } from "lucide-react";
import { ORDER_STATUS_CONFIG } from "@/lib/order-status.config";
import { cn } from "@/lib/utils";
import type { OrderStatus } from "@/types";

const statusIcons = {
  DRAFT: FilePenLine,
  PENDING: Clock,
  AWAITING_PAYMENT: Wallet,
  CONFIRMED: CircleCheck,
  PREPARING: Flower2,
  READY: PackageCheck,
  DELIVERED: Truck,
  CANCELLED: CircleX,
};

interface OrderStatusBadgeProps {
  readonly status: OrderStatus;
  readonly size?: "sm" | "md";
}

export function OrderStatusBadge({
  status,
  size = "md",
}: OrderStatusBadgeProps) {
  const config = ORDER_STATUS_CONFIG[status];

  const Icon = statusIcons[status];
  return (
    <span
      className={cn(
        "inline-flex items-center gap-1.5 rounded-full font-medium",
        config.bgColor,
        config.textColor,
        size === "sm" ? "px-2 py-0.5 text-xs" : "px-3 py-1 text-sm",
      )}
    >
      <Icon aria-hidden className="size-3.5 shrink-0" />
      {config.label}
    </span>
  );
}
