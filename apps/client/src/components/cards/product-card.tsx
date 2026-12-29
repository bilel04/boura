import { PurchaseAction } from "@/components/commerce/purchase-action";
import { PriceBlock, PromotionBadges } from "@/components/cards/promotion";
import { Flower2 } from "lucide-react";
import Image from "next/image";
import Link from "next/link";

interface ProductCardProps {
  id: string;
  name: string;
  description: string;
  price: number;
  compareAtPrice?: number;
  badge?: string;
  isNew?: boolean;
  deliverableToday?: boolean;
  imageUrl?: string;
  isFeatured?: boolean;
  isAvailable?: boolean;
  slug: string;
  // Category name, shown above the title in the catalogue.
  category?: string;
}

export function ProductCard({
  id,
  name,
  price,
  compareAtPrice,
  badge,
  isNew = false,
  deliverableToday = false,
  imageUrl,
  isFeatured = false,
  isAvailable = true,
  slug,
  category,
}: ProductCardProps) {
  const bouquet = { id, name, price, imageUrl, slug };

  if (!isAvailable) {
    return null;
  }

  return (
    <Link
      href={`/bouquets/${slug}`}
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
          className="absolute top-3 left-3"
        />

        <PurchaseAction bouquet={bouquet} variant="card-overlay" />
      </div>

      <div className="flex flex-1 flex-col gap-2.5 px-4 pt-4 pb-4.5">
        {category && (
          <span className="-mb-1.5 text-[13px] text-subtle">{category}</span>
        )}
        <h3 className="font-heading text-[19px] text-foreground">{name}</h3>

        <div className="mt-auto flex flex-wrap items-center justify-between gap-2.5">
          <PriceBlock price={price} compareAtPrice={compareAtPrice} />

          <PurchaseAction bouquet={bouquet} variant="card-inline" />
        </div>
      </div>
    </Link>
  );
}
