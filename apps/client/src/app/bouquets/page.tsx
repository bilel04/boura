import { bouquetKeys } from "@/lib/api/bouquet-keys";
import { fetchBouquetList, fetchCategories, fetchSettings, readAt } from "@/lib/api/server";
import type { GetBouquetsParams } from "@/lib/api/types";
import { SeedQueries } from "@/lib/seed-queries";
import { pageMetadata } from "@/lib/seo";
import { BouquetsCatalogue } from "./bouquets-catalogue";

export const metadata = pageMetadata({
  title: "Nos bouquets",
  description:
    "Tous les bouquets de Boura, composés à la main à Djerba : filtrez par occasion, prix et couleur.",
  path: "/bouquets",
});

type Props = { searchParams: Promise<{ search?: string | string[]; category?: string | string[] }> };

const first = (value: string | string[] | undefined) => [value].flat()[0];

export default async function BouquetsPage({ searchParams }: Props) {
  const query = await searchParams;
  const [categories, settings] = await Promise.all([
    fetchCategories().catch(() => undefined),
    fetchSettings().catch(() => undefined),
  ]);

  // Mêmes paramètres, donc même clé de cache, que le premier affichage du navigateur
  const slug = first(query.category);
  const categoryId = categories?.find((category) => category.slug === slug)?.id;
  const params: GetBouquetsParams = {
    search: first(query.search) ?? "",
    categories: categoryId ? [categoryId] : [],
    priceRanges: [],
    deliverableToday: false,
    colors: [],
    sortBy: "popular",
  };
  // En cas de panne, le navigateur réessaie et affiche l'erreur
  const list = await fetchBouquetList(params).catch(() => undefined);

  return (
    <SeedQueries
      at={readAt()}
      entries={[
        [["categories"], categories],
        [["settings"], settings],
        [bouquetKeys.list(params), list && { pages: [list], pageParams: [1] }],
      ]}
    >
      <BouquetsCatalogue />
    </SeedQueries>
  );
}
