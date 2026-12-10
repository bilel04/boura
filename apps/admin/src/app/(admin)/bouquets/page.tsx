import { Header } from "@/components/shared/Header/Header";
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
    <ErrorBoundary FallbackComponent={BouquetsFallback}>
      <Suspense
        fallback={
          <>
            <Header title="Bouquets" />
            <main className="bg-herbier-canvas px-4 pt-2 sm:px-6">
              <BouquetsSkeleton />
            </main>
          </>
        }
      >
        <BouquetsView />
      </Suspense>
    </ErrorBoundary>
  );
}
