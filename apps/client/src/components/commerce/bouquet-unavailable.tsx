"use client";

import { Button } from "@/components/ui/button";
import { useShopInfo } from "@/hooks/use-shop-info";
import { phoneHref, whatsappHref } from "@/lib/site";
import { ORDER_MESSAGE } from "@/lib/whatsapp-message";
import { MessageCircle, Phone, RefreshCw } from "lucide-react";
import Link from "next/link";

/** En vitrine : fiche introuvable ou en panne, avec toujours un moyen de joindre la boutique. */
export function BouquetUnavailable({ onRetry }: { onRetry?: () => void }) {
  const shop = useShopInfo();
  return (
    <div role="alert" className="flex flex-col items-center gap-3 rounded-[18px] bg-soft px-5 py-14 text-center">
      <h1 className="font-heading text-2xl font-semibold text-brand-dark">
        {onRetry ? "Le bouquet ne s'affiche pas" : "Ce bouquet n'est plus proposé"}
      </h1>
      <p className="max-w-md text-muted-foreground">
        {onRetry ? "Vérifiez votre connexion, puis réessayez." : "Il a peut-être été retiré de la collection."}
      </p>
      <div className="mt-2 flex flex-col gap-3 sm:flex-row">
        {onRetry ? (
          <>
            <Button onClick={onRetry}>
              <RefreshCw aria-hidden />
              Réessayer
            </Button>
            <Button asChild variant="secondary">
              <a href={phoneHref(shop.phone)}>
                <Phone aria-hidden />
                Appeler le {shop.phone}
              </a>
            </Button>
          </>
        ) : (
          <>
            <Button asChild>
              <Link href="/bouquets">Voir les bouquets</Link>
            </Button>
            <Button asChild variant="secondary">
              <a href={whatsappHref(ORDER_MESSAGE, shop.phone)} target="_blank" rel="noopener noreferrer">
                <MessageCircle aria-hidden />
                Écrire sur WhatsApp
              </a>
            </Button>
          </>
        )}
      </div>
    </div>
  );
}
