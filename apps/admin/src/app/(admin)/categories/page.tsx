import { CategoriesFallback } from "@/components/shared/Category/CategoriesFallback";
import { CategoriesSkeleton } from "@/components/shared/Category/CategoriesSkeleton";
import { CategoriesView } from "@/components/shared/Category/CategoriesView";
import { Suspense } from "react";
import { ErrorBoundary } from "react-error-boundary";

export default function CategoriesPage() {
  return (
    <main className="p-4 sm:p-8">
      <ErrorBoundary FallbackComponent={CategoriesFallback}>
        <Suspense fallback={<CategoriesSkeleton />}>
          <CategoriesView />
        </Suspense>
      </ErrorBoundary>
    </main>
  );
}
