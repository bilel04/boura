import type { CategoryListItem } from "@/hooks/use-categories";
import { bouquetKeys } from "@/lib/api/bouquet-keys";
import { fetchBouquetList, fetchSettings, readAt } from "@/lib/api/server";
import type { GetBouquetsParams } from "@/lib/api/types";
import { SeedQueries } from "@/lib/seed-queries";
import { notFound } from "next/navigation";
import { BouquetsCatalogue } from "./bouquets-catalogue";

import { first, priceParam } from "./catalogue-page-params";

export { first, priceParam };

/** `?page=N` ; toute autre valeur vaut la première page. */
export function pageNumber(value: string | string[] | undefined) {
  const page = Number(first(value));
  return Number.isInteger(page) && page > 1 ? page : 1;
}

/** Le catalogue rendu par le serveur, entier ou réduit à une occasion. */
export async function CataloguePage({
  categories,
  occasion,
  categoryId = occasion?.id,
  search = "",
  price,
  page = 1,
}: {
  categories: CategoryListItem[] | undefined;
  occasion?: CategoryListItem;
  categoryId?: string;
  search?: string;
  price?: string;
  page?: number;
}) {
  // Mêmes paramètres, donc même clé de cache, que le premier affichage du navigateur
  const params: GetBouquetsParams = {
    search,
    categories: categoryId ? [categoryId] : [],
    priceRanges: price ? [price] : [],
    deliverableToday: false,
    colors: [],
    sortBy: "popular",
  };
  // En cas de panne, le navigateur réessaie et affiche l'erreur
  const [list, settings] = await Promise.all([
    fetchBouquetList(params, page).catch(() => undefined),
    fetchSettings().catch(() => undefined),
  ]);
  if (page > 1 && list?.data.length === 0) notFound();

  return (
    <SeedQueries
      key={`${occasion?.id}-${page}-${price}`}
      at={readAt()}
      entries={[
        [["categories"], categories],
        [["settings"], settings],
        [bouquetKeys.list(params, page), list && { pages: [list], pageParams: [page] }],
      ]}
    >
      <BouquetsCatalogue occasion={occasion} initialPage={page} />
    </SeedQueries>
  );
}
