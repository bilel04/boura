import type { GetBouquetFacetsParams, GetBouquetsParams } from "./types";

// Query keys (pour cache management)
export const bouquetKeys = {
  all: ["bouquets"] as const,
  lists: () => [...bouquetKeys.all, "list"] as const,
  list: (params?: GetBouquetsParams, startPage = 1) =>
    [...bouquetKeys.lists(), params, startPage] as const,
  facets: (params?: GetBouquetFacetsParams) =>
    [...bouquetKeys.all, "facets", params] as const,
  featured: () => [...bouquetKeys.all, "featured"] as const,
  details: () => [...bouquetKeys.all, "detail"] as const,
  detail: (id: string) => [...bouquetKeys.details(), id] as const,
  bySlug: (slug: string) => [...bouquetKeys.details(), "slug", slug] as const,
};
