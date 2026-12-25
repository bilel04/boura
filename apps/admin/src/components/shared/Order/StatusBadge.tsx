import { Badge } from "@/components/ui/badge";
import { ORDER_STATUS_CONFIG } from "@/lib/order-status.config";
import type { OrderStatus } from "@/types";

export function OrderStatusBadge({ status, size }: {
  readonly status: OrderStatus;
  readonly size?: "sm" | "md";
}) {
  const { label, tone, icon } = ORDER_STATUS_CONFIG[status];
  return <Badge tone={tone} icon={icon} size={size}>{label}</Badge>;
}
