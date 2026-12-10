import { Skeleton } from "@/components/ui/skeleton";

export function InventorySkeleton() {
  return (
    <div
      role="status"
      aria-label="Chargement des produits"
      className="grid gap-2.5"
    >
      {Array.from({ length: 5 }, (_, index) => (
        <div
          key={index}
          className="grid min-h-16 grid-cols-2 items-center gap-3 rounded-xl border bg-card p-3"
        >
          <div className="grid gap-1.5">
            <Skeleton className="h-4 w-full max-w-36" />
            <Skeleton className="h-3 w-full max-w-24" />
          </div>
          <Skeleton className="h-6 w-full max-w-28 justify-self-end" />
        </div>
      ))}
    </div>
  );
}
