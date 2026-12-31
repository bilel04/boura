"use client";

import { useShopInfo } from "@/hooks/use-shop-info";
import { contactHref, phoneHref, whatsappHref } from "@/lib/site";
import { availabilityOf, bouquetMessage } from "@/lib/whatsapp-message";
import { BouquetContactView } from "@boura/storefront/bouquet-contact";
import Link from "next/link";

export { BOUQUET_ACTIONS_ID } from "@boura/storefront/bouquet-contact";
export { primaryLabelFor } from "@boura/storefront/availability";

/** En vitrine : la disponibilité et les moyens de joindre la boutique, sur la fiche. */
export function BouquetContact({
  bouquet,
}: {
  bouquet: { name: string; slug: string; price: number; status?: string; deliverableToday?: boolean };
}) {
  const shop = useShopInfo();
  const availability = availabilityOf(bouquet);
  return (
    <BouquetContactView
      availability={availability}
      phone={shop.phone}
      whatsappHref={whatsappHref(bouquetMessage(bouquet, availability), shop.phone)}
      phoneHref={phoneHref(shop.phone)}
      contactHref={contactHref(bouquet.slug)}
      link={Link}
    />
  );
}
