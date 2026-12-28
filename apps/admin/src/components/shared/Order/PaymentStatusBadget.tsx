import { Badge } from "@/components/ui/badge";
import { PAYMENT_STATUS_CONFIG } from "@/lib/payment-status.config";
import type { PaymentStatus } from "@/types";

export function PaymentStatusBadge({ status, size }: {
  readonly status: PaymentStatus;
  readonly size?: "sm" | "md";
}) {
  const { label, tone, icon } = PAYMENT_STATUS_CONFIG[status];
  return <Badge tone={tone} icon={icon} size={size}>{label}</Badge>;
}
