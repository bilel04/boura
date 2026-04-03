"use client";

import { useCart } from "@/contexts/cart";
import { formatPrice } from "@/lib/format";
import { Check, ShoppingCart } from "lucide-react";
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
  const { addItem, isInCart } = useCart();
  const [isAdding, setIsAdding] = useState(false);
  const inCart = isInCart(id);

  const handleAddToCart = (e: React.MouseEvent) => {
    e.preventDefault();
    e.stopPropagation();

    setIsAdding(!isAdding);
    addItem({
      bouquetId: id,
      name,
      price: price,
      imageUrl: imageUrl,
      slug,
    });

    setTimeout(() => {
      setIsAdding(false);
    }, 1500);
  };

  if (!isAvailable) {
    return null;
  }

  return (
    <Link
      href={`/bouquets/${slug}`}
      className="group block bg-white rounded-lg border border-gray-200 overflow-hidden hover:shadow-lg transition-all duration-300"
    >
      {/* Image Container */}
      <div className="relative aspect-square overflow-hidden bg-gray-100">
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
          disabled={isAdding || inCart}
          className={`absolute bottom-3 right-3 w-10 h-10 rounded-full flex items-center justify-center transition-all duration-200 opacity-0 group-hover:opacity-100 ${
            inCart
              ? "bg-green-500 text-white"
              : "bg-white text-[#2d5f3f] hover:bg-[#2d5f3f] hover:text-white"
          }`}
        >
          {inCart ? (
            <Check className="w-5 h-5" />
          ) : (
            <ShoppingCart className="w-5 h-5" />
          )}
        </button>
      </div>

      {/* Content */}
      <div className="p-4 space-y-3">
        {/* Title */}
        <h3
          className="text-xl font-bold text-[#2d5f3f] line-clamp-1"
          style={{ fontFamily: "Playfair Display, serif" }}
        >
          {name}
        </h3>

        {/* Description */}
        <p className="text-sm text-gray-600 line-clamp-2">{description}</p>

        {/* Footer */}
        <div className="flex items-center justify-between pt-2">
          {/* Price */}
          <div className="text-2xl font-bold text-[#d4af37]">
            {price ? formatPrice(price) : "Prix indisponible"}
          </div>

          {/* Add to Cart Button (Mobile) */}
          <button
            onClick={handleAddToCart}
            disabled={isAdding || inCart}
            className={`md:hidden flex items-center gap-2 px-4 py-2 rounded-full text-sm font-semibold transition-all duration-200 ${
              inCart
                ? "bg-green-500 text-white"
                : "bg-[#2d5f3f] text-white hover:bg-[#1d4f2f]"
            }`}
          >
            {inCart ? (
              <>
                <Check className="w-4 h-4" />
                Ajouté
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
