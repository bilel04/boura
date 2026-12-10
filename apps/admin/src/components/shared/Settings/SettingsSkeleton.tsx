import { Skeleton } from "@/components/ui/skeleton";

export function SettingsSkeleton() {
  return (
    <div
      className="mx-auto max-w-5xl space-y-4"
      role="status"
      aria-label="Chargement des réglages"
    >
      <Skeleton className="h-9 w-36" />
      <Skeleton className="h-52 rounded-xl lg:h-44" />
      <Skeleton className="h-36 rounded-xl" />
      <Skeleton className="h-64 rounded-xl" />
    </div>
  );
}
