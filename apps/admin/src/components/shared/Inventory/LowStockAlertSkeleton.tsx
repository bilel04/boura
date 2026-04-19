import { Skeleton } from "@/components/ui/skeleton";

export function LowStockAlertSkeleton() {
  return (
    <div className="w-fit min-w-[260px] rounded-xl border border-gray-100 bg-gray-50 p-5">
      <div className="flex items-start gap-3">
        {/* Icon */}
        <Skeleton className="mt-0.5 h-5 w-5 rounded-full flex-shrink-0" />
        <div className="space-y-2">
          {/* "ALERTE STOCK FAIBLE" label */}
          <Skeleton className="h-3 w-32" />
          {/* "08 Articles" */}
          <Skeleton className="h-10 w-40" />
          {/* "Voir les articles critiques" */}
          <Skeleton className="h-4 w-36" />
        </div>
      </div>
    </div>
  );
}