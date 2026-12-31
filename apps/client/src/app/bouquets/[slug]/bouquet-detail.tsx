"use client";

import { BOUQUET_ACTIONS_ID, primaryLabelFor } from "@/components/commerce/bouquet-contact";
import { BouquetUnavailable } from "@/components/commerce/bouquet-unavailable";
import { PurchaseAction } from "@/components/commerce/purchase-action";
import { StickyContactBar } from "@/components/commerce/sticky-contact-bar";
import { BackToSelection } from "@/components/commerce/back-to-selection";
import { ErrorState } from "@/components/errors/error-state";
import { useBouquetBySlug } from "@/hooks/use-bouquets";
import { useNewBadgeDays } from "@/hooks/use-settings";
import { ApiError } from "@/lib/api/client";
import { getBouquetPrice } from "@/lib/api/transform-utils";
import { galleryOf } from "@boura/storefront/bouquet";
import { BouquetFrame, BouquetView } from "@boura/storefront/bouquet-view";
import { ORDERING_ENABLED } from "@/lib/features";
import { occasionHref } from "@/lib/occasions";
import { availabilityOf, bouquetMessage } from "@/lib/whatsapp-message";
import { getCompareAtPrice, isNewBouquet } from "@/lib/promotion";
import { Phone } from "lucide-react";
import Image from "next/image";
import Link from "next/link";
import { useState } from "react";
import { Button } from "@/components/ui/button";
import { useShopInfo } from "@/hooks/use-shop-info";
import { phoneHref } from "@/lib/site";

/** En vitrine, l'appel reste possible pendant le chargement. */
function CallWhileLoading() {
  const shop = useShopInfo();
  return (
    <Button asChild variant="secondary" className="mt-6 w-full">
      <a href={phoneHref(shop.phone)}>
        <Phone aria-hidden />
        Appeler la boutique · {shop.phone}
      </a>
    </Button>
  );
}

function DetailSkeleton() {
  return (
    <div
      className="grid gap-10 lg:grid-cols-[minmax(0,1.05fr)_minmax(0,1fr)] lg:gap-14"
      aria-busy="true"
    >
      <div className="aspect-4/5 animate-pulse rounded-2xl bg-soft" />
      <div className="space-y-4 pt-2">
        <div className="h-4 w-24 animate-pulse rounded bg-soft" />
        <div className="h-12 w-2/3 animate-pulse rounded bg-soft" />
        <div className="h-8 w-1/3 animate-pulse rounded bg-soft" />
        <div className="h-28 animate-pulse rounded-2xl bg-soft" />
      </div>
    </div>
  );
}

export function BouquetDetail({ slug }: { slug: string }) {
  const { data: bouquet, isLoading, error, refetch } = useBouquetBySlug(slug, {
    retry: false,
  });
  const [selectedImage, setSelectedImage] = useState<string | null>(null);
  const newBadgeDays = useNewBadgeDays();

  const images = galleryOf(bouquet?.images);
  const isNotFound = error instanceof ApiError && error.statusCode === 404;
  const price = bouquet ? getBouquetPrice(bouquet) : 0;
  const slugOrId = bouquet ? (bouquet.slug ?? bouquet.id) : slug;
  const availability =
    bouquet &&
    availabilityOf({ status: bouquet.status, price, deliverableToday: bouquet.deliverableToday === true });

  return (
    <BouquetFrame
      name={bouquet?.name}
      link={Link}
      back={<BackToSelection />}
      footer={
        !ORDERING_ENABLED && bouquet && availability && (
          <StickyContactBar
            watchId={BOUQUET_ACTIONS_ID}
            message={bouquetMessage({ name: bouquet.name, slug: slugOrId, price }, availability)}
            primaryLabel={primaryLabelFor(availability)}
          />
        )
      }
    >
      {isLoading && <DetailSkeleton />}
      {isLoading && !ORDERING_ENABLED && <CallWhileLoading />}

      {error && !isLoading && !ORDERING_ENABLED && (
        <BouquetUnavailable onRetry={isNotFound ? undefined : () => refetch()} />
      )}

      {ORDERING_ENABLED && error && !isLoading && isNotFound && (
        <ErrorState
          title="Bouquet introuvable"
          message="Ce bouquet n'existe pas ou n'est plus proposé."
          showRetry={false}
        />
      )}

      {ORDERING_ENABLED && error && !isLoading && !isNotFound && (
        <ErrorState
          title="Impossible de charger ce bouquet"
          message="Une erreur est survenue lors du chargement. Veuillez réessayer."
          onRetry={() => refetch()}
        />
      )}

      {bouquet && (
        <BouquetView
          bouquet={{
            name: bouquet.name,
            description: bouquet.description,
            price,
            category: bouquet.category && { name: bouquet.category.name, href: occasionHref(bouquet.category) },
            isFeatured: bouquet.isFeatured,
            isNew: isNewBouquet(bouquet.createdAt, newBadgeDays),
            badge: bouquet.badge?.trim() || undefined,
            deliverableToday: bouquet.deliverableToday === true,
            colors: bouquet.colors,
            compositions: bouquet.compositions?.map((line) => ({ id: line.id, quantity: line.quantity, name: line.product.name })),
          }}
          compareAtPrice={getCompareAtPrice(bouquet, price)}
          images={images}
          currentImage={selectedImage ?? images[0]}
          onSelect={setSelectedImage}
          ordering={ORDERING_ENABLED}
          link={Link}
          image={Image}
          purchase={
            <PurchaseAction
              variant="detail"
              status={bouquet.status}
              deliverableToday={bouquet.deliverableToday === true}
              bouquet={{
                id: bouquet.id,
                name: bouquet.name,
                price,
                imageUrl: bouquet.images?.main,
                slug: bouquet.slug ?? bouquet.id,
              }}
            />
          }
        />
      )}
    </BouquetFrame>
  );
}
