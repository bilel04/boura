"use client";

import { useShopInfo } from "@/hooks/use-shop-info";
import { contactHref, phoneHref, whatsappHref } from "@/lib/site";
import { Clock, Instagram, Mail, MessageCircle, Phone } from "lucide-react";
import Link from "next/link";
import { Button } from "@/components/ui/button";

/**
 * Shown where the purchase button would be while online ordering is closed.
 * With a bouquet name, the contact channels are pre-filled with it.
 */
export function OrderingSoonNotice({
  bouquetName,
  deliverableToday = false,
}: {
  bouquetName?: string;
  deliverableToday?: boolean;
}) {
  const shop = useShopInfo();
  const message = bouquetName
    ? `Bonjour, je souhaite commander le bouquet « ${bouquetName} ».`
    : "Bonjour, je souhaite commander un bouquet.";

  return (
    <div className="rounded-[18px] bg-soft p-6">
      <p className="flex items-center gap-2 font-heading text-xl font-semibold text-brand-dark">
        <Clock aria-hidden className="size-5" />
        Commande en ligne bientôt disponible
      </p>
      <p className="mt-2 text-muted-foreground">
        {bouquetName
          ? "En attendant, commandez ce bouquet directement auprès de nous."
          : "En attendant, commandez directement auprès de nous."}
      </p>
      {deliverableToday && (
        <p className="mt-2 font-medium text-brand-dark">
          Ce bouquet est livrable aujourd&apos;hui : appelez-nous pour le recevoir
          dès ce jour.
        </p>
      )}

      <div className="mt-5 flex flex-wrap gap-3">
        <Button asChild size="sm">
          <a href={phoneHref(shop.phone)}>
            <Phone aria-hidden />
            Appeler le {shop.phone}
          </a>
        </Button>
        <Button asChild variant="secondary" size="sm">
          <a href={whatsappHref(message, shop.phone)} target="_blank" rel="noopener noreferrer">
            <MessageCircle aria-hidden />
            WhatsApp
          </a>
        </Button>
        <Button asChild variant="secondary" size="sm">
          <Link href={contactHref(bouquetName)}>
            <Mail aria-hidden />
            Nous écrire
          </Link>
        </Button>
        <Button asChild variant="secondary" size="sm">
          <a href={shop.instagram} target="_blank" rel="noopener noreferrer">
            <Instagram aria-hidden />
            Instagram
          </a>
        </Button>
      </div>
    </div>
  );
}
