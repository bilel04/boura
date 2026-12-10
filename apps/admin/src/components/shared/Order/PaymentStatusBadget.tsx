import { CircleCheck, Clock, CircleDollarSign, CircleX, TriangleAlert, Undo2 } from "lucide-react";
import { PAYMENT_STATUS_CONFIG } from "@/lib/payment-status.config";
import { cn } from "@/lib/utils";
import type { PaymentStatus } from "@/types";

const statusIcons = {
  PAID: CircleCheck,
  PENDING: Clock,
  PARTIAL: CircleDollarSign,
  CANCELLED: CircleX,
  FAILED: TriangleAlert,
  REFUNDED: Undo2,
};

interface PaymentStatusBadgeProps {
  readonly status: PaymentStatus;
  readonly size?: "sm" | "md";
}

export function PaymentStatusBadge({
  status,
  size = "md",
}: PaymentStatusBadgeProps) {
  const config = PAYMENT_STATUS_CONFIG[status];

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
