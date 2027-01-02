import { BadgeCheck, ChevronRight, Flower2, HeartHandshake, Leaf, Truck } from "lucide-react";
import type { ElementType, ReactNode } from "react";
import { cn } from "./cn";
import { Container } from "./container";
import { PriceBlock, PromotionBadges } from "./promotion";

// Engagements affichés sur tout le site (D9 de la roadmap)
const assurances = (ordering: boolean) =>
  ordering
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

/** La page d'une fiche : fil d'Ariane, contenu, puis ce qui colle au bas de l'écran. */
export function BouquetFrame({
  name,
  link: Link,
  back,
  footer,
  children,
}: {
  /** Absent tant que le bouquet n'est pas chargé. */
  name?: string;
  link: ElementType;
  back?: ReactNode;
  footer?: ReactNode;
  children: ReactNode;
}) {
  return (
    <div className="min-h-[60vh]">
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
          {name !== undefined && (
            <>
              <ChevronRight aria-hidden className="size-3.5" />
              <span aria-current="page" className="text-foreground">
                {name}
              </span>
            </>
          )}
        </nav>

        {back}

        <div className="pt-6 pb-16">{children}</div>
      </Container>
      {footer}
    </div>
  );
}

export const BOUQUET_PRICE_ID = "bouquet-price";

export interface BouquetViewData {
  name: string;
  description: string;
  /** 0 quand le prix est inconnu. */
  price: number;
  category?: { name: string; href: string };
  isFeatured?: boolean;
  isNew?: boolean;
  badge?: string;
  deliverableToday?: boolean;
  colors?: { id: string; name: string; hex: string }[];
  compositions?: { id: string; quantity: number; name: string }[];
}

export function BouquetView({
  bouquet,
  compareAtPrice,
  images,
  currentImage = images[0],
  onSelect,
  ordering = false,
  purchase,
  link: Link,
  image: Image,
}: {
  bouquet: BouquetViewData;
  compareAtPrice?: number;
  images: string[];
  currentImage?: string;
  /** Absent : les vignettes sont inactives. */
  onSelect?: (src: string) => void;
  ordering?: boolean;
  /** La disponibilité et le contact, ou l'ajout au panier. */
  purchase: ReactNode;
  link: ElementType;
  image: ElementType;
}) {
  const price = bouquet.price;
  const ASSURANCES = assurances(ordering);
  return (
    <div
      className={cn(
        "grid grid-cols-[minmax(0,1fr)] items-start gap-10 lg:grid-cols-[minmax(0,1.05fr)_minmax(0,1fr)] lg:gap-14",
        !ordering && "max-lg:gap-5",
      )}
    >
      <div>
        <div
          className={cn(
            "relative overflow-hidden rounded-2xl bg-soft",
            // En vitrine, la photo cède de la hauteur pour que le prix tienne sur le premier écran
            ordering ? "aspect-4/5" : "h-[clamp(220px,calc(100svh-480px),420px)] lg:aspect-4/5 lg:h-auto",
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
            isNew={bouquet.isNew}
            badge={bouquet.badge}
            deliverableToday={bouquet.deliverableToday}
            ordering={ordering}
            className="absolute top-4 left-4"
          />
        </div>

        {images.length > 1 && (
          <div className="mt-4 grid grid-cols-5 gap-3">
            {images.map((src, index) => (
              <button
                key={src}
                type="button"
                onClick={() => onSelect?.(src)}
                aria-disabled={onSelect ? undefined : true}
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
              href={bouquet.category.href}
              className={
                ordering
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

          <div id={BOUQUET_PRICE_ID}>
            {price ? (
              <PriceBlock
                price={price}
                compareAtPrice={compareAtPrice}
                ordering={ordering}
                size="detail"
                className="mt-4"
              />
            ) : (
              <p className={cn("mt-4 text-2xl font-semibold", ordering ? "text-gold-dark" : "text-foreground")}>
                Prix sur demande
              </p>
            )}
          </div>
        </div>

        {/* En vitrine, joindre la boutique passe avant les descriptions */}
        {!ordering && (
          <>
          {purchase}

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
          {!ordering && <h2 className="mb-2.5 text-[15px] font-semibold">Description</h2>}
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
                  {composition.quantity} × {composition.name}
                </li>
              ))}
            </ul>
          </div>
        )}

        {ordering && (
          <>
          {purchase}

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
  );
}
