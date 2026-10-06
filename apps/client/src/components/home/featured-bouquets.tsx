"use client";

import { ProductCard } from "@/components/cards/product-card";
import { NoProductsState } from "@/components/errors/empty-state";
import { ErrorState } from "@/components/errors/error-state";
import { useFeaturedBouquets } from "@/hooks/use-bouquets";
import { useNewBadgeDays } from "@/hooks/use-settings";
import { transformBouquetsToCards } from "@/lib/api/transform-utils";

function GridSkeleton() {
  return (
    <div className="grid grid-cols-2 gap-5 lg:grid-cols-4">
      {[1, 2, 3, 4].map((i) => (
        <div key={i} className="overflow-hidden rounded-xl bg-surface">
          <div className="aspect-[4/5] animate-pulse bg-soft" />
          <div className="space-y-3 p-4">
            <div className="h-5 w-3/4 animate-pulse rounded bg-soft" />
            <div className="h-4 w-1/3 animate-pulse rounded bg-soft" />
          </div>
        </div>
      ))}
    </div>
  );
}

// The bouquets the shop puts forward, read from the API.
export function FeaturedBouquets() {
  const { data: bouquets, isLoading, isError } = useFeaturedBouquets();
  const newBadgeDays = useNewBadgeDays();

  if (isLoading) {
    return <GridSkeleton />;
  }

  if (isError) {
    return (
      <ErrorState
        title="Impossible de charger les bouquets"
        message="Une erreur est survenue lors du chargement. Veuillez réessayer."
        onRetry={() => window.location.reload()}
      />
    );
  }

  const products = bouquets ? transformBouquetsToCards(bouquets, newBadgeDays) : [];

  if (products.length === 0) {
    return <NoProductsState />;
  }

  return (
    <div className="grid grid-cols-2 gap-5 lg:grid-cols-4">
      {products.map((product) => (
        <ProductCard key={product.id} {...product} />
      ))}
    </div>
  );
}
