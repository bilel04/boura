import { BouquetsFallback } from "@/components/shared/Bouquet/BouquetsFallback";
import { BouquetsSkeleton } from "@/components/shared/Bouquet/BouquetsSkeleton";
import { BouquetsView } from "@/components/shared/Bouquet/BouquetsView";
import { Suspense } from "react";
import { ErrorBoundary } from "react-error-boundary";

export const metadata = {
  title: "Bouquets — Boura Admin",
  description: "Gestion du catalogue floral",
};

export default function BouquetsPage() {
  return (
    <main className="min-w-0 bg-herbier-canvas p-4 sm:p-6">
      <ErrorBoundary FallbackComponent={BouquetsFallback}>
        <Suspense fallback={<BouquetsSkeleton />}>
          <BouquetsView />
        </Suspense>
      </ErrorBoundary>
    </main>
  );
}
