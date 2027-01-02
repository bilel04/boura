import type { Metadata } from "next";
import { ComingSoonPage } from "@/components/coming-soon/coming-soon-page";
import { fetchShopInfoCached } from "@/lib/api/server";
import { prelaunchShopInfo } from "@/lib/prelaunch-shop-info";
import { jsonLd } from "@/lib/json-ld";
import { pageMetadata } from "@/lib/seo";
import { SITE } from "@/lib/site";
import { localBusinesses } from "@/lib/structured-data";

// Remplace page.tsx quand COMING_SOON_ENABLED vaut "true" : voir pageExtensions
// dans next.config.ts.
export const revalidate = 300;

const TITLE = "Boura, fleuriste à Djerba : bientôt en fleurs";
const DESCRIPTION =
  "Notre boutique en ligne se prépare à éclore. En attendant, nous continuons de composer vos bouquets avec amour dans notre atelier à Djerba.";
const page = pageMetadata({
  title: TITLE,
  description: DESCRIPTION,
  path: "/",
  image: "/images/coming-soon-partage.jpg",
});

export const metadata: Metadata = {
  ...page,
  title: { absolute: TITLE },
  openGraph: { ...page.openGraph, title: TITLE },
  twitter: { ...page.twitter, title: TITLE },
};

export default async function PreLaunchPage() {
  const shop = await prelaunchShopInfo(fetchShopInfoCached);

  return (
    <>
      <script type="application/ld+json" dangerouslySetInnerHTML={jsonLd(localBusinesses(shop))} />
      <ComingSoonPage
        phone={shop.phone || SITE.phone}
        instagram={shop.instagram || SITE.instagram}
        facebook={shop.facebook || SITE.facebook}
      />
    </>
  );
}
