"use client";

import { useCart } from "@/contexts/cart";
import { useToast } from "@/contexts/toast";
import { ShoppingCart, Trash2 } from "lucide-react";
import { useState } from "react";

export interface PurchasableBouquet {
  id: string;
  name: string;
  price: number;
  imageUrl?: string;
  slug: string;
}

export type PurchaseVariant = "card-overlay" | "card-inline" | "detail";

interface AddToCartButtonProps {
  bouquet: PurchasableBouquet;
  variant: PurchaseVariant;
}

export function AddToCartButton({ bouquet, variant }: AddToCartButtonProps) {
  const { addItem, removeItem, isInCart } = useCart();
  const { success, warning } = useToast();
  const [isAdding, setIsAdding] = useState(false);
  const { id, name, price, imageUrl, slug } = bouquet;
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

  if (variant === "card-overlay") {
    return (
      <button
        onClick={handleAddToCart}
        disabled={isAdding}
        className={`cursor-pointer absolute bottom-3 right-3 w-10 h-10 rounded-full 
                     flex items-center justify-center transition-all duration-200  
                     ${
                       inCart
                         ? "bg-red-500 text-white hover:bg-red-600"
                         : "bg-white text-[#277475] hover:bg-[#277475] hover:text-white opacity-0 group-hover:opacity-100"
                     }`}
      >
        {inCart ? (
          <Trash2 className="w-5 h-5" />
        ) : (
          <ShoppingCart className="w-5 h-5" />
        )}
      </button>
    );
  }

  return (
    <button
      onClick={handleAddToCart}
      disabled={isAdding}
      className={`flex items-center gap-2 rounded-full font-semibold transition-all duration-200 
                       ${variant === "card-inline" ? "md:hidden px-4 py-2 text-sm" : "cursor-pointer justify-center px-8 py-4 text-base"}
                       ${
                         inCart
                           ? "bg-red-500 text-white hover:bg-red-600"
                           : "bg-[#277475] text-white hover:bg-[#1d4f2f]"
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
          {variant === "detail" ? "Ajouter au panier" : "Ajouter"}
        </>
      )}
    </button>
  );
}
