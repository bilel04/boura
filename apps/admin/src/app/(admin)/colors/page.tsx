import { CategoriesFallback } from "@/components/shared/Category/CategoriesFallback";
import { ColorsView } from "@/components/shared/Color/ColorsView";
import { Suspense } from "react";
import { ErrorBoundary } from "react-error-boundary";

export default function ColorsPage() {
  return (
    <main className="min-w-0 bg-herbier-canvas p-4 sm:p-6">
      <ErrorBoundary FallbackComponent={CategoriesFallback}>
        <Suspense fallback={null}>
          <ColorsView />
        </Suspense>
      </ErrorBoundary>
    </main>
  );
}
