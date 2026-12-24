import { Skeleton } from "@/components/ui/skeleton";

export function BouquetsSkeleton() {
  return (
    <div
      role="status"
      aria-label="Chargement des bouquets"
      className="grid gap-2.5"
    >
      {Array.from({ length: 5 }, (_, index) => (
        <div
          key={index}
          className="flex items-center gap-3 rounded-xl border bg-card p-3"
        >
          <Skeleton className="size-11 shrink-0 rounded-t-full" />
          <div className="min-w-0 flex-1 space-y-2">
            <Skeleton className="h-4 w-full max-w-36" />
            <Skeleton className="h-3 w-full max-w-24" />
          </div>
          <Skeleton className="h-6 w-20 shrink-0 rounded-full" />
        </div>
      ))}
    </div>
  );
}
