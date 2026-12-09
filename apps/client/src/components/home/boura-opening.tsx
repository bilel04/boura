"use client";

import { useShopInfo } from "@/hooks/use-shop-info";
import { SITE } from "@/lib/site";

export function BouraOpening() {
  const shop = useShopInfo();
  return (
    <section id="boura-2" className="rounded-2xl bg-soft p-6">
      <h2 className="font-heading text-2xl font-semibold text-brand-dark">Boura 2</h2>
      <p className="mt-2 whitespace-pre-line">{shop.openingAnnouncement ?? SITE.openingAnnouncement}</p>
    </section>
  );
}
