import { fetchCategories } from "@/lib/api/server";
import { occasionHref } from "@/lib/occasions";
import { pageMetadata } from "@/lib/seo";
import type { Metadata } from "next";
import { permanentRedirect } from "next/navigation";
import { CataloguePage } from "./catalogue-page";
import { first, KEEP_LIST, pageNumber, parseSelection, selectionQuery, withQuery } from "./catalogue-page-params";

type Props = {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
};

// Une sélection filtrée n'a pas d'adresses numérotées
async function readQuery(searchParams: Props["searchParams"]) {
  const query = await searchParams;
  const selection = parseSelection((name) => first(query[name]));
  return { selection, keepList: first(query[KEEP_LIST]) === "1", page: selectionQuery(selection) ? 1 : pageNumber(query.page) };
}

export async function generateMetadata({ searchParams }: Props): Promise<Metadata> {
  const { page } = await readQuery(searchParams);
  return pageMetadata({
    title: `Bouquets de fleurs à Djerba${page > 1 ? `, page ${page}` : ""}`,
    description:
      "Tous les bouquets de Boura, composés à la main à Djerba : filtrez par occasion, prix et couleur.",
    path: page > 1 ? `/bouquets?page=${page}` : "/bouquets",
  });
}

export default async function BouquetsPage({ searchParams }: Props) {
  const { selection, keepList, page } = await readQuery(searchParams);
  const categories = await fetchCategories().catch(() => undefined);

  // L'ancienne adresse d'une occasion seule mène à sa page, avec les autres filtres
  if (!keepList && !selection.search && selection.categories.length === 1) {
    const occasion = categories?.find((item) => item.slug === selection.categories[0]);
    if (occasion) {
      permanentRedirect(withQuery(occasionHref(occasion), selectionQuery({ ...selection, categories: [] })));
    }
  }

  return <CataloguePage categories={categories} selection={selection} page={page} />;
}
