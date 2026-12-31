"use client";

import { useShopInfo } from "@/hooks/use-shop-info";
import { phoneHref, whatsappHref } from "@/lib/site";
import { useCookieConsent } from "@/stores/cookie-consent-store";
import { StickyContactBarView } from "@boura/storefront/sticky-contact-bar";
import { useOutOfView } from "@boura/storefront/use-out-of-view";

/**
 * Barre fixe mobile : présente tant que les boutons de la page (`watchId`) ne
 * sont pas entièrement à l'écran.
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

  return (
    <StickyContactBarView
      // Le bandeau des cookies occupe déjà le bas de l'écran
      shown={away && hasConsented}
      primaryLabel={primaryLabel}
      whatsappHref={whatsappHref(message, shop.phone)}
      phoneHref={phoneHref(shop.phone)}
    />
  );
}
