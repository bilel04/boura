import type { GetBouquetFacetsParams, GetBouquetsParams } from "./types";

/** Filtres de la query string, les mêmes pour la liste et pour les facettes. */
export function filterParams(params: GetBouquetFacetsParams): URLSearchParams {
  const { search, categories, minPrice, maxPrice, priceRanges, deliverableToday, colors } = params;
  const queryParams = new URLSearchParams();

  if (search) queryParams.append("search", search);
  categories?.forEach((cat) => queryParams.append("categories[]", cat));
  if (minPrice !== undefined)
    queryParams.append("minPrice", minPrice.toString());
  if (maxPrice !== undefined)
    queryParams.append("maxPrice", maxPrice.toString());
  priceRanges?.forEach((range) => queryParams.append("priceRanges[]", range));
  if (deliverableToday) queryParams.append("deliverableToday", "true");
  colors?.forEach((slug) => queryParams.append("colors[]", slug));

  return queryParams;
}

/** Query string de `GET /bouquets`, côté navigateur comme côté serveur. */
export function bouquetsQuery(
  params: GetBouquetsParams & { page: number; limit: number },
): URLSearchParams {
  const queryParams = filterParams(params);
  queryParams.set("page", params.page.toString());
  queryParams.set("limit", params.limit.toString());
  if (params.sortBy) queryParams.append("sortBy", params.sortBy);
  return queryParams;
}
