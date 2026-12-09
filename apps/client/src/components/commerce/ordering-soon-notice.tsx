"use client";

import { useShopInfo } from "@/hooks/use-shop-info";
import { phoneHref } from "@/lib/site";
import { Phone } from "lucide-react";
import { Button } from "@/components/ui/button";

export function OrderingSoonNotice({
  bouquetName,
  deliverableToday = false,
}: {
  bouquetName?: string;
  deliverableToday?: boolean;
}) {
  const shop = useShopInfo();
  return (
    <div className="rounded-[18px] bg-soft p-6">
      <p className="font-heading text-xl font-semibold text-brand-dark">Commander par téléphone</p>
      <p className="mt-2 text-muted-foreground">
        {bouquetName
          ? `Indiquez « ${bouquetName} » à notre équipe pour convenir du retrait ou de la livraison.`
          : "Appelez la boutique avec le nom du bouquet et la date souhaitée."}
      </p>
      {deliverableToday && <p className="mt-2 font-medium text-brand-dark">Ce bouquet est livrable aujourd&apos;hui.</p>}
      <Button asChild className="mt-5">
        <a href={phoneHref(shop.phone)}><Phone aria-hidden />Appeler pour commander · {shop.phone}</a>
      </Button>
    </div>
  );
}
