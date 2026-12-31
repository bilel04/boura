import { Header } from "@/components/shared/Header/Header";
import { CategoriesFallback } from "@/components/shared/Category/CategoriesFallback";
import { ColorsView } from "@/components/shared/Color/ColorsView";
import { Suspense } from "react";
import { ErrorBoundary } from "react-error-boundary";

export default function ColorsPage() {
  return (
    <ErrorBoundary FallbackComponent={CategoriesFallback}>
      <Suspense
        fallback={
          <>
            <Header title="Couleurs" />
          </>
        }
      >
        <ColorsView />
      </Suspense>
    </ErrorBoundary>
  );
}
