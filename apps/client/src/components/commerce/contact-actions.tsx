"use client";

import { Button } from "@/components/ui/button";
import { useShopInfo } from "@/hooks/use-shop-info";
import { phoneHref, whatsappHref } from "@/lib/site";
import { cn } from "@/lib/utils";
import { MessageCircle, Phone } from "lucide-react";

/** WhatsApp et appel, côte à côte ou empilés, avec le numéro en clair si demandé. */
export function ContactActions({
  message,
  primaryLabel = "Demander sur WhatsApp",
  callLabel = "Appeler la boutique",
  number = false,
  onBrand = false,
  className,
  buttonsId,
  row = false,
}: {
  message: string;
  primaryLabel?: string;
  /** `{phone}` est remplacé par le numéro réglé dans l'admin. */
  callLabel?: string;
  number?: boolean;
  /** Sur un bandeau vert. */
  onBrand?: boolean;
  className?: string;
  buttonsId?: string;
  /** Côte à côte dès le téléphone, pour deux libellés courts. */
  row?: boolean;
}) {
  const shop = useShopInfo();
  return (
    <div className={cn("flex flex-col gap-3", className)}>
      <div id={buttonsId} className={cn("flex gap-3 sm:flex-row lg:flex-wrap", row ? "flex-row" : "flex-col")}>
        <Button asChild className={cn("sm:flex-auto", row && "flex-1 max-sm:px-4", onBrand && "bg-white text-brand-dark hover:bg-soft")}>
          <a href={whatsappHref(message, shop.phone)} target="_blank" rel="noopener noreferrer">
            <MessageCircle aria-hidden />
            {primaryLabel}
          </a>
        </Button>
        <Button
          asChild
          variant="secondary"
          className={cn("sm:flex-auto", row && "flex-1 max-sm:px-4", onBrand && "border-white text-white hover:bg-white hover:text-brand-dark")}
        >
          <a href={phoneHref(shop.phone)}>
            <Phone aria-hidden />
            {callLabel.replace("{phone}", shop.phone)}
          </a>
        </Button>
      </div>
      {number && (
        <p className="flex flex-wrap items-baseline justify-between gap-x-4">
          <span className="text-lg font-semibold text-brand-dark">{shop.phone}</span>
          <span className="text-sm text-muted-foreground">Téléphone et WhatsApp</span>
        </p>
      )}
    </div>
  );
}
