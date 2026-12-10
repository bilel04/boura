import { CategoriesFallback } from "@/components/shared/Category/CategoriesFallback";
import { CategoriesSkeleton } from "@/components/shared/Category/CategoriesSkeleton";
import { CategoriesView } from "@/components/shared/Category/CategoriesView";
import { Suspense } from "react";
import { ErrorBoundary } from "react-error-boundary";

export default function CategoriesPage() {
  return (
    <main className="min-w-0 bg-herbier-canvas p-4 sm:p-6">
      <ErrorBoundary FallbackComponent={CategoriesFallback}>
        <Suspense fallback={<CategoriesSkeleton />}>
          <CategoriesView />
        </Suspense>
      </ErrorBoundary>
    </main>
  );
}
