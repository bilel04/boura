import { Skeleton } from "@/components/ui/skeleton";

function GridCardSkeleton() {
  return (
    <div className="rounded-xl border bg-white overflow-hidden">
      <Skeleton className="w-full aspect-[4/3]" />
      <div className="p-4 space-y-2">
        <Skeleton className="h-5 w-3/4" />
        <Skeleton className="h-3 w-full" />
        <Skeleton className="h-3 w-2/3" />
        <div className="flex items-center justify-between pt-1">
          <Skeleton className="h-5 w-20 rounded-full" />
          <Skeleton className="h-7 w-7 rounded-md" />
        </div>
      </div>
    </div>
  );
}

function ListRowSkeleton() {
  return (
    <div className="flex items-center gap-4 px-5 py-4 border-b last:border-0">
      <Skeleton className="h-12 w-12 rounded-lg flex-shrink-0" />
      <div className="flex-1 space-y-1.5">
        <Skeleton className="h-4 w-1/4" />
        <Skeleton className="h-3 w-1/3" />
      </div>
      <Skeleton className="h-3 w-1/4 hidden sm:block" />
      <Skeleton className="h-5 w-16 rounded-full" />
      <Skeleton className="h-5 w-16 rounded-full" />
      <div className="flex gap-1">
        <Skeleton className="h-8 w-8 rounded-md" />
        <Skeleton className="h-8 w-8 rounded-md" />
      </div>
    </div>
  );
}

interface CategoriesSkeletonProps {
  readonly viewMode?: "grid" | "list";
}

export function CategoriesSkeleton({
  viewMode = "grid",
}: CategoriesSkeletonProps) {
  const listSkeletonKeys = [
    "row-1",
    "row-2",
    "row-3",
    "row-4",
    "row-5",
    "row-6",
  ];

  if (viewMode === "list") {
    return (
      <div className="rounded-xl border bg-white overflow-hidden">
        {listSkeletonKeys.map((key) => (
          <ListRowSkeleton key={key} />
        ))}
      </div>
    );
  }

  return (
    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4">
      {listSkeletonKeys.map((key) => (
        <GridCardSkeleton key={key} />
      ))}
    </div>
  );
}
