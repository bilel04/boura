import { BouquetsSkeleton } from "@/components/shared/Bouquet/BouquetsSkeleton";

export default function BouquetsLoading() {
  return (
    <main className="p-8">
      <BouquetsSkeleton />
    </main>
  );
}
