"use client";

import Image from "next/image";
import Link from "next/link";
import { ShoppingCart } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { formatPrice } from "@/lib/format";
import { useCartStore } from "@/stores/cart-store";
import { useState } from "react";

interface ProductCardProps {
  id: string;
  name: string;
  description: string;
  price: number;
  imageUrl?: string;
  isFeatured?: boolean;
  isAvailable?: boolean;
  slug?: string;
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
  const [isAdding, setIsAdding] = useState(false);
  const addItem = useCartStore((state) => state.addItem);

  const handleAddToCart = (e: React.MouseEvent) => {
    e.preventDefault();
    e.stopPropagation();

    setIsAdding(true);
    addItem({
      id,
      type: "BOUQUET",
      bouquet_id: id,
      bouquet_name: name,
      quantity: 1,
      unit_price: price,
      image_url: imageUrl,
    });

    setTimeout(() => {
      setIsAdding(false);
    }, 1500);
  };

  const productUrl = slug ? `/bouquets/${slug}` : `/bouquets/${id}`;

  if (!isAvailable) {
    return null;
  }

  return (
    <Card className="group relative overflow-hidden border border-border rounded-lg transition-all duration-200 hover:border-[#2d5f3f] hover:shadow-lg">
      <Link href={productUrl}>
        {/* Image */}
        <div className="relative aspect-square overflow-hidden bg-gray-100">
          <Image
            src={imageUrl || "/placeholder-image.jpg"}
            alt={name}
            fill
            className="object-cover transition-transform duration-300 group-hover:scale-105"
            sizes="(max-width: 768px) 100vw, (max-width: 1200px) 50vw, 33vw"
          />

          {/* Badge Coup de cœur */}
          {isFeatured && (
            <div className="absolute top-3 right-3">
              <Badge className="bg-[#d4af37] text-white font-bold uppercase text-xs tracking-wider">
                Coup de cœur
              </Badge>
            </div>
          )}

          {/* Quick Add - Desktop Only */}
          <div className="absolute bottom-3 left-1/2 -translate-x-1/2 opacity-0 group-hover:opacity-100 transition-opacity duration-200 hidden md:block">
            <Button
              onClick={handleAddToCart}
              disabled={isAdding}
              size="sm"
              className="bg-[#2d5f3f] hover:bg-[#1d4f2f] text-white font-bold text-xs rounded gap-1.5"
            >
              <ShoppingCart className="w-3.5 h-3.5" />
              {isAdding ? "Ajouté" : "Ajouter"}
            </Button>
          </div>
        </div>

        {/* Content */}
        <div className="p-3 md:p-4">
          {/* Nom */}
          <h3
            className="text-lg md:text-xl font-semibold text-[#2d5f3f] mb-2 line-clamp-1"
            style={{ fontFamily: "Playfair Display, serif" }}
          >
            {name}
          </h3>

          {/* Description */}
          <p className="text-xs md:text-sm text-gray-600 line-clamp-2 mb-3 leading-relaxed">
            {description}
          </p>

          {/* Prix */}
          <div className="text-xl md:text-2xl font-bold text-[#d4af37] mb-3 md:mb-0">
            {price ? formatPrice(price) : "Prix indisponible"}
          </div>

          {/* Bouton Mobile - En dessous du prix */}
          <div className="md:hidden mt-3">
            <Button
              onClick={handleAddToCart}
              disabled={isAdding}
              size="sm"
              className="w-full bg-[#2d5f3f] hover:bg-[#1d4f2f] text-white font-bold text-xs rounded gap-1.5 py-2"
            >
              <ShoppingCart className="w-3.5 h-3.5" />
              {isAdding ? "Ajouté au panier" : "Ajouter au panier"}
            </Button>
          </div>
        </div>
      </Link>
    </Card>
  );
}
