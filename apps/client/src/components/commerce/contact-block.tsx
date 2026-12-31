"use client";

import { Button } from "@/components/ui/button";
import { useShopInfo } from "@/hooks/use-shop-info";
import { SITE_URL } from "@/lib/seo";
import { phoneHref, whatsappHref } from "@/lib/site";
import { MessageCircle, Phone } from "lucide-react";
import { usePathname } from "next/navigation";

/** La boutique à portée de main, avec l'adresse de la page dans le message. */
export function ContactBlock({ text, message }: { text: string; message: (url: string) => string }) {
  const shop = useShopInfo();
  const pathname = usePathname();
  return (
    <div className="flex w-full flex-col items-center gap-3 rounded-[18px] bg-soft p-5 text-center lg:flex-row lg:justify-between lg:px-10 lg:text-left">
      <p className="font-medium">{text}</p>
      <div className="flex w-full flex-col gap-3 sm:w-auto sm:flex-row">
        <Button asChild variant="secondary" className="bg-surface">
          <a href={whatsappHref(message(`${SITE_URL}${pathname}`), shop.phone)} target="_blank" rel="noopener noreferrer">
            <MessageCircle aria-hidden />
            Écrire sur WhatsApp
          </a>
        </Button>
        <Button asChild variant="secondary" className="bg-surface">
          <a href={phoneHref(shop.phone)}>
            <Phone aria-hidden />
            {shop.phone}
          </a>
        </Button>
      </div>
    </div>
  );
}
