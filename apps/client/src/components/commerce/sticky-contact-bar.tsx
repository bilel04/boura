"use client";

import { useShopInfo } from "@/hooks/use-shop-info";
import { phoneHref, whatsappHref } from "@/lib/site";
import { useCookieConsent } from "@/stores/cookie-consent-store";
import { StickyContactBarView } from "@boura/storefront/sticky-contact-bar";
import { BOUQUET_PRICE_ID } from "@boura/storefront/bouquet-view";
import { useOutOfView } from "@boura/storefront/use-out-of-view";
import { usePriceCleared } from "@boura/storefront/use-price-cleared";

/**
 * Barre fixe mobile : présente tant que les boutons de la page (`watchId`) ne
 * sont pas entièrement à l'écran, et jamais par-dessus le prix.
 */
export function StickyContactBar({
  watchId,
  message,
  primaryLabel,
}: {
  watchId: string;
  message: string;
  primaryLabel: string;
}) {
  const shop = useShopInfo();
  const { hasConsented } = useCookieConsent();
  const away = useOutOfView(watchId);
  const priceCleared = usePriceCleared(BOUQUET_PRICE_ID);

  return (
    <StickyContactBarView
      // Le bandeau des cookies occupe déjà le bas de l'écran
      shown={away && priceCleared && hasConsented}
      primaryLabel={primaryLabel}
      whatsappHref={whatsappHref(message, shop.phone)}
      phoneHref={phoneHref(shop.phone)}
    />
  );
}
