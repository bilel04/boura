import { Skeleton } from "@/components/ui/skeleton";

export function InventorySkeleton() {
  return (
    <div className="flex flex-col gap-6">
      {/* Header */}
      <div className="flex items-start justify-between">
        <div className="space-y-2">
          <Skeleton className="h-9 w-72" />
          <Skeleton className="h-4 w-96" />
        </div>
        <div className="text-right space-y-2">
          <Skeleton className="h-3 w-24 ml-auto" />
          <Skeleton className="h-9 w-36 ml-auto" />
        </div>
      </div>

      {/* Alert card */}
      <Skeleton className="h-24 w-72 rounded-xl" />

      {/* Search */}
      <Skeleton className="h-10 w-64 rounded-lg" />

      {/* Filter tabs */}
      <div className="flex gap-2">
        {Array.from({ length: 5 }).map((_, i) => (
          <Skeleton key={i} className="h-9 w-28 rounded-lg" />
        ))}
      </div>

      {/* Table */}
      <div className="rounded-xl border bg-white overflow-hidden">
        {/* Header row */}
        <div className="flex gap-4 px-6 py-3 border-b bg-gray-50">
          {[22, 14, 22, 14, 16, 12].map((w, i) => (
            <Skeleton key={i} className="h-3 rounded" style={{ width: `${w}%` }} />
          ))}
        </div>

        {/* Data rows */}
        {Array.from({ length: 6 }).map((_, i) => (
          <div
            key={i}
            className="flex items-center gap-4 px-6 py-4 border-b last:border-0"
          >
            <div className="space-y-1.5" style={{ width: "22%" }}>
              <Skeleton className="h-4 w-3/4" />
              <Skeleton className="h-3 w-1/2" />
            </div>
            <div style={{ width: "14%" }}>
              <Skeleton className="h-5 w-24 rounded-full" />
            </div>
            <div className="flex items-center gap-3" style={{ width: "22%" }}>
              <Skeleton className="h-2 w-28 rounded-full" />
              <Skeleton className="h-4 w-16" />
            </div>
            <Skeleton className="h-4 w-14" style={{ width: "14%" }} />
            <Skeleton className="h-4 w-16" style={{ width: "16%" }} />
            <div className="flex justify-end" style={{ width: "12%" }}>
              <Skeleton className="h-8 w-28 rounded-md" />
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}