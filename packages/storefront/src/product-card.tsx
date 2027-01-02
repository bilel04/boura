import { Flower2 } from "lucide-react";
import type { ElementType, ReactNode } from "react";
import { PriceBlock, PromotionBadges } from "./promotion";

export interface ProductCardViewProps {
  name: string;
  price: number;
  compareAtPrice?: number;
  badge?: string;
  isNew?: boolean;
  deliverableToday?: boolean;
  isFeatured?: boolean;
  imageUrl?: string;
  // Category name, shown above the title in the catalogue.
  category?: string;
  href: string;
  ordering?: boolean;
  /** Les composants de Next.js, fournis par l'application. */
  link: ElementType;
  image: ElementType;
  /** L'ajout au panier, quand la commande en ligne est ouverte. */
  overlay?: ReactNode;
  inline?: ReactNode;
}

export function ProductCardView({
  name,
  price,
  compareAtPrice,
  badge,
  isNew = false,
  deliverableToday = false,
  isFeatured = false,
  imageUrl,
  category,
  href,
  ordering = false,
  link: Link,
  image: Image,
  overlay,
  inline,
}: ProductCardViewProps) {
  return (
    <Link
      href={href}
      className="group flex h-full flex-col overflow-hidden rounded-xl bg-surface transition-all duration-200 hover:-translate-y-1 hover:shadow-xl"
    >
      <div className="relative aspect-[4/5] shrink-0 overflow-hidden bg-soft">
        {imageUrl ? (
          <Image
            src={imageUrl}
            alt={name}
            fill
            sizes="(min-width: 1024px) 25vw, 50vw"
            className="object-cover"
          />
        ) : (
          <div className="absolute inset-0 flex items-center justify-center text-subtle">
            <Flower2 aria-hidden className="size-10" />
          </div>
        )}

        <PromotionBadges
          isFeatured={isFeatured}
          isNew={isNew}
          badge={badge}
          deliverableToday={deliverableToday}
          ordering={ordering}
          className="absolute top-3 left-3"
        />

        {overlay}
      </div>

      <div className="flex flex-1 flex-col gap-2.5 px-4 pt-4 pb-4.5">
        {category && (
          <span className="-mb-1.5 text-[13px] text-subtle">{category}</span>
        )}
        <h3 className="font-heading text-[19px] text-foreground">{name}</h3>

        <div className="mt-auto flex flex-wrap items-center justify-between gap-2.5">
          <PriceBlock price={price} compareAtPrice={compareAtPrice} ordering={ordering} />

          {inline}
        </div>
      </div>
    </Link>
  );
}
