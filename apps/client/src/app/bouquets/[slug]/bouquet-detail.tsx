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
import { PriceBlock, PromotionBadges } from "@/components/cards/promotion";
import { getBouquetPrice } from "@/lib/api/transform-utils";
import { ORDERING_ENABLED } from "@/lib/features";
import { occasionHref } from "@/lib/occasions";
import { availabilityOf, bouquetMessage } from "@/lib/whatsapp-message";
import { getCompareAtPrice, isNewBouquet } from "@/lib/promotion";
import { cn } from "@/lib/utils";
import { BadgeCheck, ChevronRight, Flower2, HeartHandshake, Leaf, Phone, Truck } from "lucide-react";
import Image from "next/image";
import Link from "next/link";
import { useState } from "react";
import { Container } from "@/components/ui/container";
import { PageShell } from "@/components/ui/page-shell";
import { Button } from "@/components/ui/button";
import { useShopInfo } from "@/hooks/use-shop-info";
import { phoneHref } from "@/lib/site";

// Engagements affichés sur tout le site (D9 de la roadmap)
const ASSURANCES = ORDERING_ENABLED
  ? [
      { icon: Truck, label: "Livraison à Djerba, 7j/7" },
      { icon: HeartHandshake, label: "Satisfait ou relivré" },
      { icon: Flower2, label: "Composé à la main, avec des fleurs fraîches" },
    ]
  : [
      { icon: Flower2, label: "Composé à la main" },
      { icon: Leaf, label: "Fleurs fraîches" },
      { icon: BadgeCheck, label: "Satisfait ou relivré" },
      { icon: Truck, label: "Livraison à Djerba" },
    ];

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

  const images = bouquet
    ? [bouquet.images?.main, ...(bouquet.images?.gallery ?? [])].filter(
        (src): src is string => !!src,
      )
    : [];
  const currentImage = selectedImage ?? images[0];
  const isNotFound = error instanceof ApiError && error.statusCode === 404;
  const price = bouquet ? getBouquetPrice(bouquet) : 0;
  const slugOrId = bouquet ? (bouquet.slug ?? bouquet.id) : slug;
  const availability =
    bouquet &&
    availabilityOf({ status: bouquet.status, price, deliverableToday: bouquet.deliverableToday === true });

  return (
    <PageShell>
      <Container>
        <nav
          aria-label="Fil d'Ariane"
          className="flex flex-wrap items-center gap-2 pt-6 text-sm text-subtle"
        >
          <Link href="/" className="transition-colors hover:text-brand-dark">
            Accueil
          </Link>
          <ChevronRight aria-hidden className="size-3.5" />
          <Link
            href="/bouquets"
            className="transition-colors hover:text-brand-dark"
          >
            Nos Bouquets
          </Link>
          {bouquet && (
            <>
              <ChevronRight aria-hidden className="size-3.5" />
              <span aria-current="page" className="text-foreground">
                {bouquet.name}
              </span>
            </>
          )}
        </nav>

        <BackToSelection />

        <div className="pt-6 pb-16">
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
            <div className="grid grid-cols-[minmax(0,1fr)] items-start gap-10 lg:grid-cols-[minmax(0,1.05fr)_minmax(0,1fr)] lg:gap-14">
              <div>
                <div
                  className={cn(
                    "relative overflow-hidden rounded-2xl bg-soft",
                    ORDERING_ENABLED ? "aspect-4/5" : "h-[350px] sm:aspect-4/5 sm:h-auto",
                  )}
                >
                  {currentImage ? (
                    <Image
                      src={currentImage}
                      alt={bouquet.name}
                      fill
                      priority
                      sizes="(min-width: 1024px) 50vw, 100vw"
                      className="object-cover"
                    />
                  ) : (
                    <div className="absolute inset-0 flex items-center justify-center">
                      <Flower2 aria-hidden className="size-16 text-rose-light" />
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
                        className={cn(
                          "relative aspect-square cursor-pointer overflow-hidden rounded-xl border-2 transition-colors",
                          src === currentImage
                            ? "border-brand"
                            : "border-transparent hover:border-border",
                        )}
                      >
                        <Image
                          src={src}
                          alt=""
                          fill
                          sizes="120px"
                          className="object-cover"
                        />
                      </button>
                    ))}
                  </div>
                )}
              </div>

              <div className="flex flex-col gap-6 lg:sticky lg:top-4">
                <div>
                  {bouquet.category && (
                    <Link
                      href={occasionHref(bouquet.category)}
                      className={
                        ORDERING_ENABLED
                          ? "text-[13px] font-semibold tracking-widest text-gold-dark uppercase hover:underline"
                          : "inline-flex min-h-11 items-center text-[15px] font-semibold text-brand-dark underline underline-offset-4"
                      }
                    >
                      {bouquet.category.name}
                    </Link>
                  )}
                  <h1 className="mt-1.5 font-heading text-[clamp(2rem,4vw,3rem)] leading-[1.08] font-semibold text-brand-dark">
                    {bouquet.name}
                  </h1>

                  {price ? (
                    <PriceBlock
                      price={price}
                      compareAtPrice={getCompareAtPrice(bouquet, price)}
                      size="detail"
                      className="mt-4"
                    />
                  ) : (
                    <p className={cn("mt-4 text-2xl font-semibold", ORDERING_ENABLED ? "text-gold-dark" : "text-foreground")}>
                      Prix sur demande
                    </p>
                  )}
                </div>

                {/* En vitrine, joindre la boutique passe avant les descriptions */}
                {!ORDERING_ENABLED && (
                  <>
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

                  <ul className="space-y-2.5 border-t border-foreground/12 pt-5">
                    {ASSURANCES.map(({ icon: Icon, label }) => (
                      <li
                        key={label}
                        className="flex items-center gap-3 text-[15px] text-muted-foreground"
                      >
                        <Icon aria-hidden className="size-5 shrink-0 text-brand" />
                        {label}
                      </li>
                    ))}
                  </ul>
                  </>
                )}

                <div>
                  {!ORDERING_ENABLED && <h2 className="mb-2.5 text-[15px] font-semibold">Description</h2>}
                  <p className="leading-relaxed whitespace-pre-line text-muted-foreground">
                    {bouquet.description}
                  </p>
                </div>

                {bouquet.colors && bouquet.colors.length > 0 && (
                  <div>
                    <h2 className="mb-2.5 text-[15px] font-semibold">Couleurs</h2>
                    <ul className="flex flex-wrap gap-2">
                      {bouquet.colors.map((color) => (
                        <li
                          key={color.id}
                          className="flex items-center gap-2 rounded-full bg-surface py-1.5 pr-3.5 pl-2 text-sm"
                        >
                          {/* The hairline keeps a white swatch visible */}
                          <span
                            aria-hidden
                            className="size-5 rounded-full border border-foreground/25"
                            style={{ backgroundColor: color.hex }}
                          />
                          {color.name}
                        </li>
                      ))}
                    </ul>
                  </div>
                )}

                {bouquet.compositions && bouquet.compositions.length > 0 && (
                  <div className="rounded-2xl bg-soft p-5">
                    <h2 className="mb-3 text-[15px] font-semibold">Composition</h2>
                    <ul className="space-y-1.5 text-muted-foreground">
                      {bouquet.compositions.map((composition) => (
                        <li key={composition.id}>
                          {composition.quantity} × {composition.product.name}
                        </li>
                      ))}
                    </ul>
                  </div>
                )}

                {ORDERING_ENABLED && (
                  <>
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

                  <ul className="space-y-2.5 border-t border-foreground/12 pt-5">
                    {ASSURANCES.map(({ icon: Icon, label }) => (
                      <li
                        key={label}
                        className="flex items-center gap-3 text-[15px] text-muted-foreground"
                      >
                        <Icon aria-hidden className="size-5 shrink-0 text-brand" />
                        {label}
                      </li>
                    ))}
                  </ul>
                  </>
                )}
              </div>
            </div>
          )}
        </div>
      </Container>
      {!ORDERING_ENABLED && bouquet && availability && (
        <StickyContactBar
          watchId={BOUQUET_ACTIONS_ID}
          message={bouquetMessage({ name: bouquet.name, slug: slugOrId, price }, availability)}
          primaryLabel={primaryLabelFor(availability)}
        />
      )}
    </PageShell>
  );
}
