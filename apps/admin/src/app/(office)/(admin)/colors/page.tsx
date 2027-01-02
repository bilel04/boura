import { Header } from "@/components/shared/Header/Header";
import { CategoriesFallback } from "@/components/shared/Category/CategoriesFallback";
import { ColorsView } from "@/components/shared/Color/ColorsView";
import { ListSkeleton } from "@/components/shared/LoadState";
import { Suspense } from "react";
import { ErrorBoundary } from "react-error-boundary";

export default function ColorsPage() {
  return (
    <ErrorBoundary FallbackComponent={CategoriesFallback}>
      <Suspense
        fallback={
          <>
            <Header title="Couleurs" />
            <main className="bg-herbier-canvas px-4 pt-2 sm:px-6">
              <ListSkeleton label="Chargement des couleurs" />
            </main>
          </>
        }
      >
        <ColorsView />
      </Suspense>
    </ErrorBoundary>
  );
}
