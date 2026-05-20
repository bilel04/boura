import { Skeleton } from "@/components/ui/skeleton";

export function BouquetsSkeleton() {
  return (
    <div className="rounded-xl border bg-white overflow-hidden">
      {/* Header row */}
      <div className="flex gap-4 px-6 py-3 border-b bg-gray-50">
        {[8, 22, 14, 24, 12, 12, 8].map((w, i) => (
          <Skeleton
            key={i}
            className="h-3 rounded"
            style={{ width: `${w}%` }}
          />
        ))}
      </div>

      {/* Data rows */}
      {Array.from({ length: 5 }).map((_, i) => (
        <div
          key={i}
          className="flex items-center gap-4 px-6 py-4 border-b last:border-0"
        >
          <Skeleton
            className="h-14 w-14 rounded-lg flex-shrink-0"
            style={{ width: "8%" }}
          />
          <div className="space-y-1.5" style={{ width: "22%" }}>
            <Skeleton className="h-4 w-3/4" />
            <Skeleton className="h-3 w-1/2" />
          </div>
          <Skeleton
            className="h-5 w-20 rounded-full"
            style={{ width: "14%" }}
          />
          <div className="flex gap-1.5" style={{ width: "24%" }}>
            <Skeleton className="h-5 w-16 rounded-md" />
            <Skeleton className="h-5 w-16 rounded-md" />
            <Skeleton className="h-5 w-12 rounded-md" />
          </div>
          <Skeleton className="h-4 w-14" style={{ width: "12%" }} />
          <Skeleton
            className="h-6 w-24 rounded-full"
            style={{ width: "12%" }}
          />
          <div className="flex gap-1 justify-end" style={{ width: "8%" }}>
            <Skeleton className="h-8 w-8 rounded-md" />
            <Skeleton className="h-8 w-8 rounded-md" />
          </div>
        </div>
      ))}
    </div>
  );
}
