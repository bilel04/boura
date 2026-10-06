import bouquetsService from "@/lib/api/bouquets-service";
import type {
  Bouquet,
  GetBouquetFacetsParams,
  GetBouquetsParams,
} from "@/lib/api/types";
import {
  keepPreviousData,
  useInfiniteQuery,
  useQuery,
  UseQueryOptions,
} from "@tanstack/react-query";

// Query keys (pour cache management)
export const bouquetKeys = {
  all: ["bouquets"] as const,
  lists: () => [...bouquetKeys.all, "list"] as const,
  list: (params?: GetBouquetsParams) =>
    [...bouquetKeys.lists(), params] as const,
  facets: (params?: GetBouquetFacetsParams) =>
    [...bouquetKeys.all, "facets", params] as const,
  featured: () => [...bouquetKeys.all, "featured"] as const,
  details: () => [...bouquetKeys.all, "detail"] as const,
  detail: (id: string) => [...bouquetKeys.details(), id] as const,
  bySlug: (slug: string) => [...bouquetKeys.details(), "slug", slug] as const,
};

/**
 * Hook pour récupérer tous les bouquets
 */
export function useBouquets(params: GetBouquetsParams) {
  return useInfiniteQuery({
    queryKey: bouquetKeys.list(params),
    queryFn: ({ pageParam }) =>
      bouquetsService.getBouquets({ ...params, page: pageParam as number }),
    initialPageParam: 1,
    getNextPageParam: (lastPage) => {
      if (lastPage.pagination.hasMore) {
        return lastPage.pagination.page + 1;
      }
      return undefined;
    },
    staleTime: 5 * 60 * 1000,
  });
}

/**
 * Compteurs à côté des filtres. Les anciens compteurs restent affichés pendant
 * le rechargement, pour que la colonne de filtres ne clignote pas à chaque case.
 */
export function useBouquetFacets(params: GetBouquetFacetsParams) {
  return useQuery({
    queryKey: bouquetKeys.facets(params),
    queryFn: () => bouquetsService.getFacets(params),
    placeholderData: keepPreviousData,
    staleTime: 5 * 60 * 1000,
  });
}

/*  queryKey: ['bouquets', filters],
    queryFn: ({ pageParam = 1 }) =>
      bouquetsService.getBouquets({
        page: pageParam,
        limit: 12,
        search: filters.search || undefined,
        categories: filters.categories.length > 0 ? filters.categories : undefined,
        minPrice: filters.minPrice,
        maxPrice: filters.maxPrice,
        sortBy: filters.sortBy,
      }),
    getNextPageParam: (lastPage, pages) => {
      if (lastPage.pagination.hasMore) {
        return lastPage.pagination.page + 1;
      }
      return undefined;
    }, */

/**
 * Hook pour récupérer les bouquets featured
 */
export function useFeaturedBouquets(
  options?: Omit<UseQueryOptions<Bouquet[]>, "queryKey" | "queryFn">,
) {
  return useQuery({
    queryKey: bouquetKeys.featured(),
    queryFn: () => bouquetsService.getFeaturedBouquets(),
    staleTime: 5 * 60 * 1000, // 5 minutes
    ...options,
  });
}

/**
 * Hook pour récupérer un bouquet par ID
 */
export function useBouquet(
  id: string,
  options?: Omit<UseQueryOptions<Bouquet>, "queryKey" | "queryFn">,
) {
  return useQuery({
    queryKey: bouquetKeys.detail(id),
    queryFn: () => bouquetsService.getBouquetById(id),
    enabled: !!id,
    staleTime: 10 * 60 * 1000, // 10 minutes
    ...options,
  });
}

/**
 * Hook pour récupérer un bouquet par slug
 */
export function useBouquetBySlug(
  slug: string,
  options?: Omit<UseQueryOptions<Bouquet>, "queryKey" | "queryFn">,
) {
  return useQuery({
    queryKey: bouquetKeys.bySlug(slug),
    queryFn: () => bouquetsService.getBouquetBySlug(slug),
    enabled: !!slug,
    staleTime: 10 * 60 * 1000, // 10 minutes
    ...options,
  });
}
