"use client";

import { Button } from "@/components/ui/button";
import { useShopInfo } from "@/hooks/use-shop-info";
import { phoneHref, whatsappHref } from "@/lib/site";
import { useCookieConsent } from "@/stores/cookie-consent-store";
import { cn } from "@/lib/utils";
import { MessageCircle, Phone } from "lucide-react";
import { useEffect, useState } from "react";

/**
 * Barre fixe mobile : présente tant que les boutons de la page (`watchId`) ne
 * sont pas entièrement à l'écran. `sticky` en fin de contenu : elle s'arrête
 * avant le pied de page sans jamais le couvrir.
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
  // Cachée tant que l'observateur n'a rien dit : même rendu serveur et navigateur
  const [away, setAway] = useState(false);

  useEffect(() => {
    const target = document.getElementById(watchId);
    if (!target) return;
    const observer = new IntersectionObserver(([entry]) => setAway(entry.intersectionRatio < 0.99), {
      threshold: [0, 0.99, 1],
    });
    observer.observe(target);
    return () => observer.disconnect();
  }, [watchId]);

  // Le bandeau des cookies occupe déjà le bas de l'écran
  const shown = away && hasConsented;

  return (
    <div
      data-sticky-contact
      className={cn(
        "sticky bottom-0 z-40 flex gap-2 border-t border-border bg-surface px-3 pt-3 pb-[calc(0.75rem+env(safe-area-inset-bottom))] shadow-lg lg:hidden",
        !shown && "invisible",
      )}
    >
      <Button asChild className="min-w-0 flex-1 px-4">
        <a href={whatsappHref(message, shop.phone)} target="_blank" rel="noopener noreferrer">
          <MessageCircle aria-hidden />
          {primaryLabel}
        </a>
      </Button>
      <Button asChild variant="secondary" className="px-4">
        <a href={phoneHref(shop.phone)}>
          <Phone aria-hidden />
          Appeler
        </a>
      </Button>
    </div>
  );
}
