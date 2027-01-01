import { bouquetKeys } from "@/queries/bouquets";
import type { CreateInventoryItemDto } from "@/schemas/inventory.schema";
import type { UpdateStockPayload } from "@/services/inventory";
import { inventoryService } from "@/services/inventory";
import { dashboardKeys } from "./orders";
import type {
  InventoryFilters,
  PaginatedInventory,
  InventoryStats,
  InventoryItem,
} from "@/types/inventory";
import {
  useQuery,
  useMutation,
  useQueryClient,
  useInfiniteQuery,
} from "@tanstack/react-query";

const PAGE_SIZE = 5;

// ─── Query Keys ──────────────────────────────────────────────────────────────

export const inventoryKeys = {
  all: ["inventory"] as const,
  search: (q: string) => ["inventory", "search", q] as const,
  lists: () => [...inventoryKeys.all, "list"] as const,
  list: (filters?: Partial<InventoryFilters>) =>
    [...inventoryKeys.lists(), filters] as const,
  lowStock: () => [...inventoryKeys.all, "low-stock"] as const,
  stats: () => [...inventoryKeys.all, "stats"] as const,
  movements: (id: string) => [...inventoryKeys.all, "movements", id] as const,
  detail: (id: string) => [...inventoryKeys.all, "detail", id] as const,
};

// ─── Queries ─────────────────────────────────────────────────────────────────

/**
 * Recherche produits pour l'autocomplete de composition — GET /admin/products?search=...
 * Activé à partir de 2 caractères, pagination infinie.
 */
export function useProductSearch(q: string) {
  return useInfiniteQuery<PaginatedInventory>({
    queryKey: inventoryKeys.search(q),
    queryFn: ({ pageParam }) =>
      inventoryService.getAll({
        search: q,
        page: pageParam as number,
        limit: 10,
        available: "true",
      }),
    initialPageParam: 1,
    getNextPageParam: (lastPage) =>
      lastPage.page < lastPage.totalPages ? lastPage.page + 1 : undefined,
    enabled: q.length >= 2,
  });
}

export function useCreateProduct() {
  const queryClient = useQueryClient();

  return useMutation<InventoryItem, Error, CreateInventoryItemDto>({
    mutationFn: (dto) => inventoryService.create(dto),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: inventoryKeys.lists() });
      queryClient.invalidateQueries({ queryKey: inventoryKeys.stats() });
      queryClient.invalidateQueries({ queryKey: bouquetKeys.quality() });
      queryClient.invalidateQueries({ queryKey: dashboardKeys.stats() });
      queryClient.invalidateQueries({ queryKey: inventoryKeys.lowStock() });
    },
  });
}

/**
 * Liste paginée avec filtres — appelle GET /admin/products?...
 */
export function useInventoryItems(filters?: Partial<InventoryFilters>) {
  return useInfiniteQuery<PaginatedInventory>({
    queryKey: inventoryKeys.list(filters),
    initialPageParam: 1,
    queryFn: ({ pageParam }) => {
      const params: Record<string, string | number | boolean | undefined> = {
        page: pageParam as number,
        limit: PAGE_SIZE,
      };

      if (filters?.search) params.search = filters.search;
      if (filters?.unit) params.unit = filters.unit;
      if (filters?.stockStatus) params.stockStatus = filters.stockStatus;

      if (filters?.sortBy) {
        const sortMap: Record<string, string> = {
          stock_level: "stock_quantity",
          name: "name",
          price: "price",
        };
        params.sortBy = sortMap[filters.sortBy] ?? filters.sortBy;
        params.order = filters.order ?? "ASC";
      }

      // available: undefined → pas envoyé (backend retourne tout)
      if (filters?.available !== undefined) {
        params.available = String(filters.available);
      }

      // lowStock: true → backend filtre stock <= threshold
      if (filters?.lowStock === true) {
        params.lowStock = true;
      }

      if (filters?.minPrice !== undefined) {
        params.minPrice = filters.minPrice;
      }

      if (filters?.maxPrice !== undefined) {
        params.maxPrice = filters.maxPrice;
      }

      return inventoryService.getAll(params);
    },
    getNextPageParam: (lastPage) =>
      lastPage.page < lastPage.totalPages ? lastPage.page + 1 : undefined,
    staleTime: 30_000,
  });
}

/**
 * Stats globales (total value, low stock count) — GET /admin/products/stats
 */
export function useInventoryStats() {
  return useQuery<InventoryStats>({
    queryKey: inventoryKeys.stats(),
    queryFn: () => inventoryService.getStats(),
    staleTime: 30_000,
  });
}

/**
 * Articles en stock faible — GET /admin/products/low-stock
 */
export function useLowStockItems() {
  return useQuery<InventoryItem[]>({
    queryKey: inventoryKeys.lowStock(),
    queryFn: () => inventoryService.getLowStock(),
    staleTime: 60_000,
  });
}

/**
 * Détail d'un produit — GET /admin/products/:id
 */
export function useInventoryItem(id: string) {
  return useQuery<InventoryItem>({
    queryKey: inventoryKeys.detail(id),
    queryFn: () => inventoryService.getById(id),
    enabled: Boolean(id),
    staleTime: 60_000,
  });
}

// ─── Mutations ────────────────────────────────────────────────────────────────

export function useStockMovements(itemId: string) {
  return useQuery({
    queryKey: inventoryKeys.movements(itemId),
    queryFn: () => inventoryService.getMovements(itemId),
  });
}

export function useUpdateStock(itemId: string) {
  const queryClient = useQueryClient();

  return useMutation<InventoryItem, Error, UpdateStockPayload>({
    mutationFn: (payload) => inventoryService.updateStock(itemId, payload),
    onSuccess: (updatedItem) => {
      queryClient.setQueryData(inventoryKeys.detail(itemId), updatedItem);
    },
    onSettled: async () => {
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: inventoryKeys.all }),
        // Le stock change le statut des bouquets, pas seulement leur vérification
        queryClient.invalidateQueries({ queryKey: bouquetKeys.all }),
        queryClient.invalidateQueries({ queryKey: dashboardKeys.stats() }),
      ]);
    },
  });
}

/**
 * Ajout de stock (réapprovisionnement) — PATCH /admin/products/:id/stock (ADD)
 */
export function useAddStock(itemId: string) {
  const queryClient = useQueryClient();

  return useMutation<InventoryItem, Error, { quantity: number }>({
    mutationFn: ({ quantity }) =>
      inventoryService.updateStock(itemId, { quantity, operation: "ADD" }),
    onSuccess: (updatedItem) => {
      queryClient.setQueryData(inventoryKeys.detail(itemId), updatedItem);
      queryClient.invalidateQueries({ queryKey: inventoryKeys.lists() });
      queryClient.invalidateQueries({ queryKey: inventoryKeys.lowStock() });
      queryClient.invalidateQueries({ queryKey: inventoryKeys.stats() });
      queryClient.invalidateQueries({ queryKey: bouquetKeys.quality() });
      queryClient.invalidateQueries({ queryKey: dashboardKeys.stats() });
    },
  });
}

/**
 * Suppression (soft delete) — DELETE /admin/products/:id
 */
export function useRemoveProduct() {
  const queryClient = useQueryClient();

  return useMutation<{ message: string }, Error, string>({
    mutationFn: (id) => inventoryService.remove(id),
    onSuccess: (_result, id) => {
      queryClient.removeQueries({ queryKey: inventoryKeys.detail(id) });
      queryClient.invalidateQueries({ queryKey: inventoryKeys.lists() });
      queryClient.invalidateQueries({ queryKey: inventoryKeys.stats() });
      queryClient.invalidateQueries({ queryKey: bouquetKeys.quality() });
      queryClient.invalidateQueries({ queryKey: dashboardKeys.stats() });
    },
  });
}

const unitsKey = ["inventory-units"] as const;

export function useUnits() {
  return useQuery({ queryKey: unitsKey, queryFn: () => inventoryService.getUnits() });
}

/** Ajoute ou retire une unité ; l'API répond avec la liste à jour. */
export function useEditUnits() {
  const queryClient = useQueryClient();
  const onSuccess = (units: string[]) => queryClient.setQueryData(unitsKey, units);
  return {
    add: useMutation({ mutationFn: (name: string) => inventoryService.addUnit(name), onSuccess }),
    remove: useMutation({ mutationFn: (unit: string) => inventoryService.removeUnit(unit), onSuccess }),
  };
}
