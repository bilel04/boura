import { bouquetKeys } from "@/lib/api/bouquet-keys";
import { fetchBouquetBySlug, fetchSettings, fetchShopInfo, readAt } from "@/lib/api/server";
import { getBouquetPrice } from "@/lib/api/transform-utils";
import type { Bouquet } from "@/lib/api/types";
import { jsonLd } from "@/lib/json-ld";
import { SeedQueries } from "@/lib/seed-queries";
import { breadcrumb } from "@/lib/structured-data";
import { pageMetadata, SITE_URL, summary } from "@/lib/seo";
import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { cache } from "react";
import { BouquetDetail } from "./bouquet-detail";

type Props = { params: Promise<{ slug: string }> };

// Une seule requête pour les métadonnées et pour la page
const getBouquet = cache(fetchBouquetBySlug);

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const bouquet = await getBouquet((await params).slug);
  if (!bouquet) return { title: "Bouquet introuvable" };

  return pageMetadata({
    title: `${bouquet.name}, livraison à Djerba`,
    description: summary(bouquet.description),
    path: `/bouquets/${bouquet.slug ?? bouquet.id}`,
    image: bouquet.images?.main,
  });
}

function productData(bouquet: Bouquet) {
  const price = getBouquetPrice(bouquet);
  const url = `${SITE_URL}/bouquets/${bouquet.slug ?? bouquet.id}`;
  const availability =
    bouquet.status === "on_order"
      ? "PreOrder"
      : bouquet.isAvailable
        ? "InStock"
        : "OutOfStock";

  return {
    "@context": "https://schema.org",
    "@type": "Product",
    name: bouquet.name,
    description: summary(bouquet.description),
    image: bouquet.images?.main ? [new URL(bouquet.images.main, SITE_URL).href] : undefined,
    url,
    // Sans prix connu, pas d'offre : un prix à zéro serait faux
    offers: price
      ? {
          "@type": "Offer",
          price: price.toFixed(3),
          priceCurrency: "TND",
          availability: `https://schema.org/${availability}`,
          url,
        }
      : undefined,
  };
}

export default async function BouquetPage({ params }: Props) {
  const { slug } = await params;
  const bouquet = await getBouquet(slug);
  if (!bouquet) notFound();

  const [settings, shop] = await Promise.all([
    fetchSettings().catch(() => undefined),
    fetchShopInfo().catch(() => undefined),
  ]);

  return (
    <>
      <script type="application/ld+json" dangerouslySetInnerHTML={jsonLd(productData(bouquet))} />
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={jsonLd(
          breadcrumb([
            { name: "Nos Bouquets", path: "/bouquets" },
            { name: bouquet.name, path: `/bouquets/${bouquet.slug ?? bouquet.id}` },
          ]),
        )}
      />
      <SeedQueries
        at={readAt()}
        entries={[
          [bouquetKeys.bySlug(slug), bouquet],
          [["shop-info"], shop],
          [["settings"], settings],
        ]}
      >
        <BouquetDetail slug={slug} />
      </SeedQueries>
    </>
  );
}
