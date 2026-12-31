import type { GetBouquetsParams } from "@/lib/api/types";

/**
 * La sélection du catalogue et son adresse. Le serveur et le navigateur passent
 * tous deux par ici : mêmes paramètres, donc même clé de cache.
 */
// Les tris par nom de l'API ne sont pas proposés
export type SortBy = Exclude<NonNullable<GetBouquetsParams["sortBy"]>, "name_asc" | "name_desc">;

export interface Selection {
  search: string;
  // Slugs : sur la page d'une occasion, elle n'y figure pas
  categories: string[];
  priceRanges: string[];
  deliverableToday: boolean;
  colors: string[];
  // Le choix du visiteur ; sans lui, le tri dépend des facettes
  sortBy: SortBy | undefined;
}

export const EMPTY_SELECTION: Selection = {
  search: "",
  categories: [],
  priceRanges: [],
  deliverableToday: false,
  colors: [],
  sortBy: undefined,
};

const SORT_SLUGS: Record<SortBy, string> = {
  popular: "popularite",
  newest: "recents",
  price_asc: "prix-croissant",
  price_desc: "prix-decroissant",
};

export const first = (value: string | string[] | undefined) => [value].flat()[0];

const list = (value: string | null | undefined, keep: (item: string) => boolean) =>
  [...new Set((value ?? "").split(",").filter(keep))];

// L'admin laisse saisir un slug libre (`fete_meres`) : seul l'aberrant est écarté
const isSlug = (item: string) => /^[^\s/?#&<>"]+$/.test(item);

/** `60-99.99` ou `100-`, les seules formes que l'API accepte. */
const isRange = (item: string) => {
  const match = item.match(/^(\d+(?:\.\d+)?)-(\d+(?:\.\d+)?)?$/);
  return !!match && !(match[2] && Number(match[1]) > Number(match[2]));
};

const byStart = (a: string, b: string) => parseFloat(a) - parseFloat(b);

/** Valeurs triées : une même sélection a toujours la même adresse. */
export function normalize(selection: Selection): Selection {
  return {
    ...selection,
    categories: [...selection.categories].sort(),
    priceRanges: [...selection.priceRanges].sort(byStart),
    colors: [...selection.colors].sort(),
  };
}

/** Lit une adresse ; toute valeur inconnue est ignorée. */
export function parseSelection(get: (name: string) => string | null | undefined): Selection {
  const sort = get("tri");
  return normalize({
    search: get("search") ?? "",
    categories: list(get("category"), isSlug),
    priceRanges: list(get("prix"), isRange),
    deliverableToday: get("aujourdhui") === "1",
    colors: list(get("couleur"), isSlug),
    sortBy: (Object.keys(SORT_SLUGS) as SortBy[]).find((key) => SORT_SLUGS[key] === sort),
  });
}

/** La query string d'une sélection, sans le `?`. */
export function selectionQuery(selection: Selection): string {
  const { search, categories, priceRanges, colors, deliverableToday, sortBy } = normalize(selection);
  const query = new URLSearchParams();
  if (categories.length) query.set("category", categories.join(","));
  if (search) query.set("search", search);
  if (priceRanges.length) query.set("prix", priceRanges.join(","));
  if (colors.length) query.set("couleur", colors.join(","));
  if (deliverableToday) query.set("aujourdhui", "1");
  if (sortBy) query.set("tri", SORT_SLUGS[sortBy]);
  // Une virgule se lit aussi bien telle quelle
  return query.toString().replaceAll("%2C", ",");
}

export const withQuery = (path: string, query: string) => (query ? `${path}?${query}` : path);

/**
 * Posée sur une adresse que le catalogue écrit avec une seule occasion : le
 * serveur ne la prend pas pour un ancien lien, et « Retour » retrouve la liste.
 */
export const KEEP_LIST = "liste";

export function catalogueAddress(path: string, selection: Selection) {
  const query = selectionQuery(selection);
  const redirected = selection.categories.length === 1 && !selection.search;
  return withQuery(path, redirected ? `${query}&${KEEP_LIST}=1` : query);
}

/** Les paramètres demandés à l'API pour une sélection. */
export function listParams(
  selection: Selection,
  categoryIds: string[],
  sortBy: SortBy = selection.sortBy ?? "popular",
): GetBouquetsParams {
  return {
    search: selection.search,
    categories: categoryIds,
    priceRanges: selection.priceRanges,
    deliverableToday: selection.deliverableToday,
    colors: selection.colors,
    sortBy,
  };
}

/** `?page=N` ; toute autre valeur vaut la première page. */
export function pageNumber(value: string | string[] | null | undefined) {
  const page = Number(first(value ?? undefined));
  return Number.isInteger(page) && page > 1 ? page : 1;
}
