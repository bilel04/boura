"use client";

import Link from "next/link";
import { ShoppingBag } from "lucide-react";
import { useCartCount } from "@/contexts/cart/use-cart";

export function HeaderCart({ className }: { className?: string }) {
  const count = useCartCount();

  return (
    <Link href="/panier" aria-label="Panier" className={className}>
      <ShoppingBag aria-hidden />
      <span className="hidden sm:inline">Panier</span>
      <span className="absolute right-1.5 top-0 flex h-[18px] min-w-[18px] items-center justify-center rounded-full bg-rose-light px-1 text-[11px] font-semibold text-white">
        {count}
      </span>
    </Link>
  );
}
