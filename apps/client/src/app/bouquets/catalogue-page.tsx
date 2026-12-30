import type { CategoryListItem } from "@/hooks/use-categories";
import { bouquetKeys } from "@/lib/api/bouquet-keys";
import { fetchBouquetList, fetchSettings, readAt } from "@/lib/api/server";
import { SeedQueries } from "@/lib/seed-queries";
import { notFound } from "next/navigation";
import { BouquetsCatalogue } from "./bouquets-catalogue";
import { listParams, type Selection } from "./catalogue-page-params";

/** Le catalogue rendu par le serveur, entier ou réduit à une occasion. */
export async function CataloguePage({
  categories,
  occasion,
  selection,
  page = 1,
}: {
  categories: CategoryListItem[] | undefined;
  occasion?: CategoryListItem;
  selection: Selection;
  page?: number;
}) {
  const categoryIds = occasion
    ? [occasion.id]
    : selection.categories.flatMap((slug) => categories?.find((item) => item.slug === slug)?.id ?? []);
  // Mêmes paramètres, donc même clé de cache, que le premier affichage du navigateur
  const params = listParams(selection, categoryIds);
  // En cas de panne, le navigateur réessaie et affiche l'erreur
  const [list, settings] = await Promise.all([
    fetchBouquetList(params, page).catch(() => undefined),
    fetchSettings().catch(() => undefined),
  ]);
  if (page > 1 && list?.data.length === 0) notFound();

  return (
    <SeedQueries
      // Les filtres n'y sont pas : le catalogue suit l'adresse sans être remonté
      key={`${occasion?.id}-${page}`}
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
