import { PAYMENT_STATUS_CONFIG } from "@/lib/payment-status.config";
import { cn } from "@/lib/utils";
import { PaymentStatus } from "@/types";

interface PaymentStatusBadgeProps {
  readonly status: PaymentStatus;
  readonly size?: "sm" | "md";
}

export function PaymentStatusBadge({
  status,
  size = "md",
}: PaymentStatusBadgeProps) {
  const config = PAYMENT_STATUS_CONFIG[status];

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
