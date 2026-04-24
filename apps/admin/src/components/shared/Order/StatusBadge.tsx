import { ORDER_STATUS_CONFIG } from "@/lib/order-status.config";
import { cn } from "@/lib/utils";
import { OrderStatus } from "@/types";

interface OrderStatusBadgeProps {
  readonly status: OrderStatus;
  readonly size?: "sm" | "md";
}

export function OrderStatusBadge({
  status,
  size = "md",
}: OrderStatusBadgeProps) {
  const config = ORDER_STATUS_CONFIG[status];

  return (
    <span
      className={cn(
        "inline-flex items-center gap-1.5 rounded-full font-medium",
        config.bgColor,
        config.textColor,
        size === "sm" ? "px-2 py-0.5 text-xs" : "px-3 py-1 text-sm",
      )}
    >
      <span className={cn("rounded-full", config.dotColor, "h-1.5 w-1.5")} />
      {config.label}
    </span>
  );
}
