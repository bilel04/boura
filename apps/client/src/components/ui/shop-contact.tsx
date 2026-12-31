"use client";

import { useShopInfo } from "@/hooks/use-shop-info";
import { phoneHref } from "@/lib/site";
import { cn } from "@/lib/utils";

/** Le téléphone ou l'e-mail de la boutique, dans un texte juridique. */
export function ShopContact({ type, className }: { type: "phone" | "email"; className?: string }) {
  const shop = useShopInfo();
  return (
    <a
      href={type === "phone" ? phoneHref(shop.phone) : `mailto:${shop.email}`}
      className={cn("text-brand underline-offset-2 hover:underline", type === "phone" && "whitespace-nowrap", className)}
    >
      {type === "phone" ? shop.phone : shop.email}
    </a>
  );
}
