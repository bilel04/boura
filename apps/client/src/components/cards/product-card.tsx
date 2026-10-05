import { PurchaseAction } from "@/components/commerce/purchase-action";
import { formatPrice } from "@/lib/format";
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
}

export function ProductCard({
  id,
  name,
  description,
  price,
  imageUrl,
  isFeatured = false,
  isAvailable = true,
  slug,
}: ProductCardProps) {
  const bouquet = { id, name, price, imageUrl, slug };

  if (!isAvailable) {
    return null;
  }

  return (
    <Link
      href={`/bouquets/${slug}`}
      className="group block bg-white rounded-lg border border-gray-200 overflow-hidden 
                 hover:shadow-lg transition-all duration-300 
                 h-full flex flex-col"
    >
      {/* Image Container - Ratio fixe */}
      <div className="relative aspect-square overflow-hidden bg-gray-100 flex-shrink-0">
        {imageUrl ? (
          <Image
            src={imageUrl}
            alt={name}
            fill
            className="object-cover group-hover:scale-105 transition-transform duration-300"
          />
        ) : (
          <div className="absolute inset-0 flex items-center justify-center bg-gray-200">
            <span className="text-gray-400 text-4xl">🌸</span>
          </div>
        )}

        {/* Featured Badge */}
        {isFeatured && (
          <div className="absolute top-3 left-3 bg-[#d4af37] text-white text-xs font-bold px-3 py-1 rounded-full">
            Coup de cœur
          </div>
        )}

        {/* Quick Add Button (Desktop) */}
        <PurchaseAction bouquet={bouquet} variant="card-overlay" />
      </div>

      {/* Content - Hauteur fixe */}
      <div className="p-4 flex-1 flex flex-col">
        {/* Title - Hauteur fixe 2 lignes */}
        <h3
          className="text-xl font-bold text-[#277475] line-clamp-2 min-h-[3.5rem]"
          style={{ fontFamily: "Playfair Display, serif" }}
        >
          {name}
        </h3>

        {/* Description - Hauteur fixe 2 lignes */}
        <p className="text-sm text-gray-600 line-clamp-2 min-h-[2.5rem] mt-2 mb-3">
          {description}
        </p>

        {/* Footer - Toujours en bas */}
        <div className="flex items-center justify-between pt-2 mt-auto border-t border-gray-100">
          {/* Price */}
          <div className="text-2xl font-bold text-[#d4af37]">
            {price ? formatPrice(price) : "Prix indisponible"}
          </div>

          {/* Add to Cart Button (Mobile) */}
          <PurchaseAction bouquet={bouquet} variant="card-inline" />
        </div>
      </div>
    </Link>
  );
}
