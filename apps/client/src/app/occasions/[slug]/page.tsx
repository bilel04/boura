import { CataloguePage } from "@/app/bouquets/catalogue-page";
import { first, pageNumber, parseSelection, selectionQuery } from "@/app/bouquets/catalogue-page-params";
import { fetchCategories } from "@/lib/api/server";
import { jsonLd } from "@/lib/json-ld";
import { occasionHref, occasionTitle } from "@/lib/occasions";
import { pageMetadata, summary } from "@/lib/seo";
import { breadcrumb } from "@/lib/structured-data";
import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { cache } from "react";

type Props = {
  params: Promise<{ slug: string }>;
  searchParams: Promise<Record<string, string | string[] | undefined>>;
};

// Une seule requête pour les métadonnées et pour la page. Une panne de l'API
// reste une erreur : répondre 404 ferait sortir la page des moteurs de recherche.
const getCategories = cache(fetchCategories);
const getOccasion = async (slug: string) =>
  (await getCategories()).find((category) => category.slug === slug);

// Une sélection filtrée n'a pas d'adresses numérotées. L'occasion vient de
// l'adresse de la page, pas d'un paramètre.
function readQuery(query: Record<string, string | string[] | undefined>) {
  const selection = { ...parseSelection((name) => first(query[name])), categories: [] };
  return { selection, page: selectionQuery(selection) ? 1 : pageNumber(query.page) };
}

export async function generateMetadata({ params, searchParams }: Props): Promise<Metadata> {
  const occasion = await getOccasion((await params).slug);
  if (!occasion) return { title: "Occasion introuvable" };

  const { page } = readQuery(await searchParams);
  const path = occasionHref(occasion);
  const title = occasionTitle(occasion.name);
  return {
    ...pageMetadata({
      title: `${title} à Djerba${page > 1 ? `, page ${page}` : ""}`,
      description: summary(
        `${title} : créations de Boura, composées à la main à Djerba. ${occasion.description ?? ""}`,
      ),
      path: page > 1 ? `${path}?page=${page}` : path,
      image: occasion.imageUrl || undefined,
    }),
    // Une occasion sans bouquet n'a rien à montrer dans les résultats
    ...(occasion.bouquetCount === 0 && { robots: { index: false, follow: true } }),
  };
}

export default async function OccasionPage({ params, searchParams }: Props) {
  const occasion = await getOccasion((await params).slug);
  if (!occasion) notFound();

  const { selection, page } = readQuery(await searchParams);

  return (
    <>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={jsonLd(
          breadcrumb([
            { name: "Catégories", path: "/categories" },
            { name: occasion.name, path: occasionHref(occasion) },
          ]),
        )}
      />
      <CataloguePage
        categories={await getCategories()}
        occasion={occasion}
        selection={selection}
        page={page}
      />
    </>
  );
}
