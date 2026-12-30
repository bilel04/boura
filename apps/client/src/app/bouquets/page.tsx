import { fetchCategories } from "@/lib/api/server";
import { occasionHref } from "@/lib/occasions";
import { pageMetadata } from "@/lib/seo";
import type { Metadata } from "next";
import { permanentRedirect } from "next/navigation";
import { CataloguePage, first, pageNumber, priceParam } from "./catalogue-page";

type Props = {
  searchParams: Promise<Partial<Record<"search" | "category" | "page" | "prix", string | string[]>>>;
};

// Une recherche ou une occasion n'a pas d'adresses numérotées
async function readQuery(searchParams: Props["searchParams"]) {
  const query = await searchParams;
  const search = first(query.search) ?? "";
  const category = first(query.category);
  const price = priceParam(query.prix);
  return { search, category, price, page: search || category || price ? 1 : pageNumber(query.page) };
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
  const { search, category: slug, price, page } = await readQuery(searchParams);
  const categories = await fetchCategories().catch(() => undefined);
  const category = slug ? categories?.find((item) => item.slug === slug) : undefined;
  // L'ancienne adresse d'une occasion mène à sa page
  if (category && !search) permanentRedirect(occasionHref(category) + (price ? `?prix=${price}` : ""));

  return (
    <CataloguePage categories={categories} categoryId={category?.id} search={search} price={price} page={page} />
  );
}
