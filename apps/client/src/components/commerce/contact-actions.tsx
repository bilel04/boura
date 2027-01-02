"use client";

import { useShopInfo } from "@/hooks/use-shop-info";
import { phoneHref, whatsappHref } from "@/lib/site";
import { ContactActionsView, type ContactActionsViewProps } from "@boura/storefront/contact-actions";

/** WhatsApp et appel, avec le numéro réglé dans l'admin. */
export function ContactActions({
  message,
  ...props
}: { message: string } & Omit<ContactActionsViewProps, "phone" | "whatsappHref" | "phoneHref" | "anchor">) {
  const shop = useShopInfo();
  return (
    <ContactActionsView
      {...props}
      phone={shop.phone}
      whatsappHref={whatsappHref(message, shop.phone)}
      phoneHref={phoneHref(shop.phone)}
    />
  );
}
