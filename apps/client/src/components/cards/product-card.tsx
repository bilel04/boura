"use client";

import { useCart } from "@/contexts/cart";
import { useToast } from "@/contexts/toast";
import { formatPrice } from "@/lib/format";
import { ShoppingCart, Trash2 } from "lucide-react";
import Image from "next/image";
import Link from "next/link";
import { useState } from "react";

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
  const { addItem, removeItem, isInCart } = useCart();
  const { success, warning } = useToast();
  const [isAdding, setIsAdding] = useState(false);
  const inCart = isInCart(id);

  const handleAddToCart = (e: React.MouseEvent) => {
    e.preventDefault();
    e.stopPropagation();

    if (inCart) {
      removeItem(id);
      warning(`"${name}" a été retiré du panier.`);
    } else {
      setIsAdding(true);
      addItem({ bouquetId: id, name, price, imageUrl, slug });
      success(`"${name}" a été ajouté au panier !`);
      setTimeout(() => setIsAdding(false), 1500);
    }
  };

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
        <button
          onClick={handleAddToCart}
          disabled={isAdding}
          className={`cursor-pointer absolute bottom-3 right-3 w-10 h-10 rounded-full 
                     flex items-center justify-center transition-all duration-200  
                     ${
                       inCart
                         ? "bg-red-500 text-white hover:bg-red-600"
                         : "bg-white text-[#2d5f3f] hover:bg-[#2d5f3f] hover:text-white opacity-0 group-hover:opacity-100"
                     }`}
        >
          {inCart ? (
            <Trash2 className="w-5 h-5" />
          ) : (
            <ShoppingCart className="w-5 h-5" />
          )}
        </button>
      </div>

      {/* Content - Hauteur fixe */}
      <div className="p-4 flex-1 flex flex-col">
        {/* Title - Hauteur fixe 2 lignes */}
        <h3
          className="text-xl font-bold text-[#2d5f3f] line-clamp-2 min-h-[3.5rem]"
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
          <button
            onClick={handleAddToCart}
            disabled={isAdding}
            className={`md:hidden flex items-center gap-2 px-4 py-2 rounded-full 
                       text-sm font-semibold transition-all duration-200 
                       ${
                         inCart
                           ? "bg-red-500 text-white hover:bg-red-600"
                           : "bg-[#2d5f3f] text-white hover:bg-[#1d4f2f]"
                       }`}
          >
            {inCart ? (
              <>
                <Trash2 className="w-4 h-4" />
                Retirer
              </>
            ) : isAdding ? (
              <>
                <div className="w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin" />
                Ajout...
              </>
            ) : (
              <>
                <ShoppingCart className="w-4 h-4" />
                Ajouter
              </>
            )}
          </button>
        </div>
      </div>
    </Link>
  );
}