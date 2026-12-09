import { cn } from "@/lib/utils";
import { BOUQUET_STATUS_CONFIG } from "@/types/bouquet";
import type { BouquetStatus } from "@/types/bouquet";

interface BouquetStatusBadgeProps {
  readonly status: BouquetStatus;
  readonly className?: string;
}

export function BouquetStatusBadge({
  status,
  className,
}: BouquetStatusBadgeProps) {
  const cfg = BOUQUET_STATUS_CONFIG[status];

  return (
    <span
      className={cn(
        "inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-medium",
        cfg.bgColor,
        cfg.textColor,
        className,
      )}
    >
      <span className={cn("h-1.5 w-1.5 rounded-full", cfg.dotColor)} />
      {cfg.label}
    </span>
  );
}
