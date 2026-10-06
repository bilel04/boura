"use client";

import { PurchaseAction } from "@/components/commerce/purchase-action";
import { ErrorState } from "@/components/errors/error-state";
import { useBouquetBySlug } from "@/hooks/use-bouquets";
import { useNewBadgeDays } from "@/hooks/use-settings";
import { ApiError } from "@/lib/api/client";
import { PriceBlock, PromotionBadges } from "@/components/cards/promotion";
import { getBouquetPrice } from "@/lib/api/transform-utils";
import { getCompareAtPrice, isNewBouquet } from "@/lib/promotion";
import { ArrowLeft } from "lucide-react";
import Image from "next/image";
import Link from "next/link";
import { use, useState } from "react";
import { Container } from "@/components/ui/container";
import { PageShell } from "@/components/ui/page-shell";

export default function BouquetPage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = use(params);
  const { data: bouquet, isLoading, error, refetch } = useBouquetBySlug(slug, {
    retry: false,
  });
  const [selectedImage, setSelectedImage] = useState<string | null>(null);
  const newBadgeDays = useNewBadgeDays();

  const images = bouquet
    ? [bouquet.images?.main, ...(bouquet.images?.gallery ?? [])].filter(
        (src): src is string => !!src,
      )
    : [];
  const currentImage = selectedImage ?? images[0];
  const isNotFound = error instanceof ApiError && error.statusCode === 404;

  return (
    <PageShell className="pt-8 pb-16">
      <Container className="max-w-6xl">
        <Link
          href="/bouquets"
          className="inline-flex items-center gap-2 text-sm font-semibold text-brand hover:gap-3 transition-all mb-8"
        >
          <ArrowLeft className="w-4 h-4" />
          Tous les bouquets
        </Link>

        {isLoading && (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-10" aria-busy="true">
            <div className="aspect-square rounded-2xl bg-gray-200 animate-pulse" />
            <div className="space-y-4">
              <div className="h-10 w-2/3 rounded bg-gray-200 animate-pulse" />
              <div className="h-6 w-1/3 rounded bg-gray-200 animate-pulse" />
              <div className="h-24 rounded bg-gray-200 animate-pulse" />
            </div>
          </div>
        )}

        {error && !isLoading && isNotFound && (
          <ErrorState
            title="Bouquet introuvable"
            message="Ce bouquet n'existe pas ou n'est plus proposé."
            showRetry={false}
          />
        )}

        {error && !isLoading && !isNotFound && (
          <ErrorState
            title="Impossible de charger ce bouquet"
            message="Une erreur est survenue lors du chargement. Veuillez réessayer."
            onRetry={() => refetch()}
          />
        )}

        {bouquet && (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-10">
            <div>
              <div className="relative aspect-square overflow-hidden rounded-2xl bg-gray-100">
                {currentImage ? (
                  <Image
                    src={currentImage}
                    alt={bouquet.name}
                    fill
                    priority
                    sizes="(min-width: 768px) 50vw, 100vw"
                    className="object-cover"
                  />
                ) : (
                  <div className="absolute inset-0 flex items-center justify-center bg-gray-200">
                    <span className="text-gray-400 text-6xl">🌸</span>
                  </div>
                )}
                <PromotionBadges
                  isFeatured={bouquet.isFeatured}
                  isNew={isNewBouquet(bouquet.createdAt, newBadgeDays)}
                  badge={bouquet.badge?.trim() || undefined}
                  deliverableToday={bouquet.deliverableToday === true}
                  className="absolute top-4 left-4"
                />
              </div>

              {images.length > 1 && (
                <div className="mt-4 grid grid-cols-5 gap-3">
                  {images.map((src, index) => (
                    <button
                      key={src}
                      type="button"
                      onClick={() => setSelectedImage(src)}
                      aria-label={`Voir la photo ${index + 1}`}
                      aria-pressed={src === currentImage}
                      className={`relative aspect-square overflow-hidden rounded-lg border-2 cursor-pointer transition-colors ${
                        src === currentImage
                          ? "border-brand"
                          : "border-transparent hover:border-gray-300"
                      }`}
                    >
                      <Image src={src} alt="" fill sizes="120px" className="object-cover" />
                    </button>
                  ))}
                </div>
              )}
            </div>

            <div>
              <h1
                className="text-4xl md:text-5xl font-bold text-brand font-heading"
              >
                {bouquet.name}
              </h1>

              {getBouquetPrice(bouquet) ? (
                <PriceBlock
                  price={getBouquetPrice(bouquet)}
                  compareAtPrice={getCompareAtPrice(bouquet, getBouquetPrice(bouquet))}
                  size="detail"
                  className="mt-4"
                />
              ) : (
                <p className="mt-4 text-3xl font-bold text-gold">Prix sur demande</p>
              )}

              <p className="mt-6 text-gray-700 leading-relaxed whitespace-pre-line">
                {bouquet.description}
              </p>

              {bouquet.compositions?.length > 0 && (
                <div className="mt-8">
                  <h2 className="text-sm font-semibold uppercase tracking-wider text-gray-500 mb-3">
                    Composition
                  </h2>
                  <ul className="space-y-1 text-gray-700">
                    {bouquet.compositions.map((composition) => (
                      <li key={composition.id}>
                        {composition.quantity} × {composition.product.name}
                      </li>
                    ))}
                  </ul>
                </div>
              )}

              <div className="mt-8">
                <PurchaseAction
                  variant="detail"
                  deliverableToday={bouquet.deliverableToday === true}
                  bouquet={{
                    id: bouquet.id,
                    name: bouquet.name,
                    price: getBouquetPrice(bouquet),
                    imageUrl: bouquet.images?.main,
                    slug: bouquet.slug ?? bouquet.id,
                  }}
                />
              </div>
            </div>
          </div>
        )}
      </Container>
    </PageShell>
  );
}
