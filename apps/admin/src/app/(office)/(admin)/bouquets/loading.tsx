import { Header } from "@/components/shared/Header/Header";
import { BouquetsSkeleton } from "@/components/shared/Bouquet/BouquetsSkeleton";

export default function BouquetsLoading() {
  return (
    <>
      <Header title="Bouquets" />
      <main className="bg-herbier-canvas px-4 pt-2 sm:px-6">
        <BouquetsSkeleton />
      </main>
    </>
  );
}
