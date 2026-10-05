import { PurchaseAction } from "@/components/commerce/purchase-action";
import { formatPrice } from "@/lib/format";
import { Flower2 } from "lucide-react";
import Image from "next/image";
import Link from "next/link";

interface ProductCardProps {
  id: string;
  name: string;
  description: string;
  price: number;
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
            alt=""
            fill
            sizes="(min-width: 1024px) 25vw, 50vw"
            className="object-cover"
          />
        ) : (
          <div className="absolute inset-0 flex items-center justify-center text-subtle">
            <Flower2 aria-hidden className="size-10" />
          </div>
        )}

        {isFeatured && (
          <div className="absolute top-3 left-3 rounded-full bg-gold-light px-2.5 py-1 text-xs font-semibold text-foreground">
            Coup de cœur
          </div>
        )}

        <PurchaseAction bouquet={bouquet} variant="card-overlay" />
      </div>

      <div className="flex flex-1 flex-col gap-2.5 px-4 pt-4 pb-4.5">
        {category && (
          <span className="-mb-1.5 text-[13px] text-subtle">{category}</span>
        )}
        <h3 className="font-heading text-[19px] text-foreground">{name}</h3>

        <div className="mt-auto flex flex-wrap items-center justify-between gap-2.5">
          <div className="font-semibold whitespace-nowrap text-brand-dark">
            {price ? formatPrice(price) : "Prix indisponible"}
          </div>

          <PurchaseAction bouquet={bouquet} variant="card-inline" />
        </div>
      </div>
    </Link>
  );
}
