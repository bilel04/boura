import { Badge, type Tone } from "@/components/ui/badge";
import { BOUQUET_STATUS_CONFIG } from "@/types/bouquet";
import type { BouquetStatus } from "@/types/bouquet";
import { Archive, CircleCheck, CircleX, Clock, type LucideIcon } from "lucide-react";

const STYLES: Record<BouquetStatus, { tone: Tone; icon: LucideIcon }> = {
  available: { tone: "green", icon: CircleCheck },
  on_order: { tone: "ochre", icon: Clock },
  out_of_stock: { tone: "red", icon: CircleX },
  retired: { tone: "neutral", icon: Archive },
};

export function BouquetStatusBadge({ status }: { readonly status: BouquetStatus }) {
  return (
    <Badge {...STYLES[status]} size="sm">
      {BOUQUET_STATUS_CONFIG[status].label}
    </Badge>
  );
}
