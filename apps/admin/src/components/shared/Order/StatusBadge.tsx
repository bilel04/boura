import { Badge } from "@/components/ui/badge";
import { ORDER_STATUS_CONFIG, orderStatusLabel } from "@/lib/order-status.config";
import type { Order, OrderStatus } from "@/types";

export function OrderStatusBadge({ status, deliveryType, size }: {
  readonly status: OrderStatus;
  readonly deliveryType?: Order["deliveryType"];
  readonly size?: "sm" | "md";
}) {
  const { tone, icon } = ORDER_STATUS_CONFIG[status];
  return <Badge tone={tone} icon={icon} size={size}>{orderStatusLabel(status, deliveryType)}</Badge>;
}
