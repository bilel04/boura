import { Header } from "@/components/shared/Header/Header";
import { CategoriesFallback } from "@/components/shared/Category/CategoriesFallback";
import { CategoriesSkeleton } from "@/components/shared/Category/CategoriesSkeleton";
import { CategoriesView } from "@/components/shared/Category/CategoriesView";
import { Suspense } from "react";
import { ErrorBoundary } from "react-error-boundary";

export default function CategoriesPage() {
  return (
    <ErrorBoundary FallbackComponent={CategoriesFallback}>
      <Suspense
        fallback={
          <>
            <Header title="Catégories" />
            <main className="bg-herbier-canvas px-4 pt-2 sm:px-6">
              <CategoriesSkeleton />
            </main>
          </>
        }
      >
        <CategoriesView />
      </Suspense>
    </ErrorBoundary>
  );
}
