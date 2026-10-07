"use client";

import { useShopInfo } from "@/hooks/use-shop-info";
import { contactHref, phoneHref, whatsappHref } from "@/lib/site";
import { Clock, Instagram, Mail, MessageCircle, Phone } from "lucide-react";
import Link from "next/link";

const ACTION_CLASS =
  "inline-flex items-center justify-center gap-2 px-5 py-3 rounded-full text-sm font-semibold transition-colors duration-200";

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
    <div className="rounded-2xl bg-surface p-6 shadow-md">
      <p className="flex items-center gap-2 text-lg font-semibold text-brand-dark">
        <Clock className="w-5 h-5" />
        Commande en ligne bientôt disponible
      </p>
      <p className="mt-2 text-gray-700">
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
        <a
          href={phoneHref(shop.phone)}
          className={`${ACTION_CLASS} bg-brand text-white hover:bg-brand-dark`}
        >
          <Phone className="w-4 h-4" />
          Appeler le {shop.phone}
        </a>
        <a
          href={whatsappHref(message, shop.phone)}
          target="_blank"
          rel="noopener noreferrer"
          className={`${ACTION_CLASS} border border-brand text-brand hover:bg-brand hover:text-white`}
        >
          <MessageCircle className="w-4 h-4" />
          WhatsApp
        </a>
        <Link
          href={contactHref(bouquetName)}
          className={`${ACTION_CLASS} border border-brand text-brand hover:bg-brand hover:text-white`}
        >
          <Mail className="w-4 h-4" />
          Nous écrire
        </Link>
        <a
          href={shop.instagram}
          target="_blank"
          rel="noopener noreferrer"
          className={`${ACTION_CLASS} border border-brand text-brand hover:bg-brand hover:text-white`}
        >
          <Instagram className="w-4 h-4" />
          Instagram
        </a>
      </div>
    </div>
  );
}
