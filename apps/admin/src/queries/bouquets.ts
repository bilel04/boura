import {
  useInfiniteQuery,
  useQuery,
  useMutation,
  useQueryClient,
} from "@tanstack/react-query";

import type {
  CreateBouquetDto,
  UpdateBouquetDto,
} from "@/schemas/bouquet.schema";
import { bouquetService } from "@/services/bouquets";
import {
  Bouquet,
  BouquetFilters,
  PAGE_SIZE_BOUQUET,
  PaginatedBouquets,
} from "@/types/bouquet";

// ─── Query Keys ──────────────────────────────────────────────────────────────

export const bouquetKeys = {
  all: ["bouquets"] as const,
  search: (q: string) => ["bouquets", "search", q] as const,
  quality: () => ["bouquets", "quality"] as const,
  lists: () => [...bouquetKeys.all, "list"] as const,
  list: (filters?: Partial<BouquetFilters>, page?: number) =>
    [...bouquetKeys.lists(), filters, page] as const,
  detail: (id: string) => [...bouquetKeys.all, "detail", id] as const,
};

export function useBouquetSearch(q: string) {
  return useInfiniteQuery({
    queryKey: bouquetKeys.search(q),
    queryFn: ({ pageParam }) => bouquetService.search(q, pageParam),
    initialPageParam: 1,
    getNextPageParam: (lastPage) =>
      lastPage.pagination.hasMore ? lastPage.pagination.page + 1 : undefined,
    enabled: q.length >= 2,
  });
}

// ─── Queries ─────────────────────────────────────────────────────────────────

export function useBouquets(filters: Partial<BouquetFilters>, page: number) {
  return useQuery<PaginatedBouquets>({
    queryKey: bouquetKeys.list(filters, page),
    queryFn: () => {
      const params: Record<string, string | number | undefined> = {
        page,
        limit: PAGE_SIZE_BOUQUET,
      };

      if (filters.search) params.search = filters.search;
      if (filters.status) params.status = filters.status;
      if (filters.categoryId) params.categoryId = filters.categoryId;
      if (filters.sortBy) params.sortBy = filters.sortBy;
      if (filters.order) params.order = filters.order;
      if (filters.check) params.check = filters.check;
      if (filters.colorId) params.colorId = filters.colorId;

      return bouquetService.getAll(params);
    },
    staleTime: 30_000,
    placeholderData: (prev) => prev, // garde les données précédentes pendant le chargement de la nouvelle page
  });
}

const LINKED_PAGE_SIZE = 10;

/**
 * Les bouquets touchés par une couleur ou un produit, retirés compris. Rien n'est
 * gardé d'une ouverture à l'autre : un ancien « 0 bouquet » ne doit pas autoriser
 * une désactivation.
 */
export function useLinkedBouquets(link: { colorId: string } | { productId: string }) {
  return useInfiniteQuery<PaginatedBouquets>({
    queryKey: [...bouquetKeys.all, "linked", link],
    queryFn: ({ pageParam }) =>
      bouquetService.getAll({
        ...link,
        page: pageParam as number,
        limit: LINKED_PAGE_SIZE,
        sortBy: "name",
        order: "ASC",
      }),
    initialPageParam: 1,
    getNextPageParam: (lastPage) =>
      lastPage.page < lastPage.totalPages ? lastPage.page + 1 : undefined,
    gcTime: 0,
  });
}

/** Requête à part : une panne ici ne cache pas les commandes du tableau de bord. */
export function useCatalogQuality() {
  return useQuery({
    queryKey: bouquetKeys.quality(),
    queryFn: () => bouquetService.quality(),
  });
}

export function useBouquet(id: string) {
  return useQuery<Bouquet>({
    queryKey: bouquetKeys.detail(id),
    queryFn: () => bouquetService.getById(id),
    enabled: Boolean(id),
    staleTime: 60_000,
  });
}

// ─── Mutations ────────────────────────────────────────────────────────────────

export function useCreateBouquet() {
  const queryClient = useQueryClient();
  return useMutation<Bouquet, Error, CreateBouquetDto>({
    mutationFn: (dto) => bouquetService.create(dto),
    onSettled: () => {
      queryClient.invalidateQueries({ queryKey: bouquetKeys.all });
    },
  });
}

export function useUpdateBouquet(id: string) {
  const queryClient = useQueryClient();
  return useMutation<Bouquet, Error, UpdateBouquetDto>({
    mutationFn: (dto) => bouquetService.update(id, dto),
    onSuccess: (updated) => {
      queryClient.setQueryData(bouquetKeys.detail(id), updated);
      queryClient.invalidateQueries({ queryKey: bouquetKeys.all });
    },
  });
}

export function useActivateBouquet() {
  const queryClient = useQueryClient();
  return useMutation<Bouquet, Error, string>({
    mutationFn: (id) =>
      bouquetService.update(id, { status: "available" }),
    onSuccess: (updated) => {
      queryClient.setQueryData(bouquetKeys.detail(updated.id), updated);
      queryClient.invalidateQueries({ queryKey: bouquetKeys.all });
    },
  });
}

export function useDeleteBouquet() {
  const queryClient = useQueryClient();
  return useMutation<{ message: string }, Error, string>({
    mutationFn: (id) => bouquetService.remove(id),
    onSuccess: (_res, id) => {
      queryClient.removeQueries({ queryKey: bouquetKeys.detail(id) });
      queryClient.invalidateQueries({ queryKey: bouquetKeys.all });
    },
  });
}
