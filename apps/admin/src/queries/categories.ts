import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { bouquetKeys } from "./bouquets";
import { categoryService } from "@/services/categories";
import type { Category, BouquetSummary, DeactivateCheck } from "@/types/category";
import type { CreateCategoryDto, UpdateCategoryDto } from "@/schemas/category.schema";

// ─── Query Keys ───────────────────────────────────────────────────────────────

export const categoryKeys = {
  all: ["categories"] as const,
  lists: () => [...categoryKeys.all, "list"] as const,
  list: () => [...categoryKeys.lists()] as const,
  detail: (id: string) => [...categoryKeys.all, "detail", id] as const,
  bouquets: (id: string) => [...categoryKeys.all, id, "bouquets"] as const,
  deactivateCheck: (id: string) =>
    [...categoryKeys.all, id, "deactivate-check"] as const,
};

// ─── Queries ──────────────────────────────────────────────────────────────────

export function useCategories() {
  return useQuery<Category[]>({
    queryKey: categoryKeys.list(),
    queryFn: () => categoryService.getAll(),
    staleTime: 5 * 60_000,
  });
}

export function useCategoryBouquets(id: string, enabled: boolean) {
  return useQuery<BouquetSummary[]>({
    queryKey: categoryKeys.bouquets(id),
    queryFn: () => categoryService.getBouquets(id),
    enabled: enabled && Boolean(id),
    staleTime: 30_000,
  });
}

export function useDeactivateCheck(id: string, enabled: boolean) {
  return useQuery<DeactivateCheck>({
    queryKey: categoryKeys.deactivateCheck(id),
    queryFn: () => categoryService.checkDeactivate(id),
    enabled: enabled && Boolean(id),
    staleTime: 0,
  });
}

// ─── Mutations ────────────────────────────────────────────────────────────────

export function useActivateCategory() {
  const queryClient = useQueryClient();
  return useMutation<Category, Error, string>({
    mutationFn: (id) => categoryService.activate(id),
    onSuccess: (updated) => {
      queryClient.setQueryData(categoryKeys.detail(updated.id), updated);
      queryClient.invalidateQueries({ queryKey: categoryKeys.lists() });
      queryClient.invalidateQueries({ queryKey: bouquetKeys.all });
    },
  });
}

export function useDeactivateCategory() {
  const queryClient = useQueryClient();
  return useMutation<{ message: string }, Error, string>({
    mutationFn: (id) => categoryService.remove(id),
    onSuccess: (_res, id) => {
      queryClient.removeQueries({ queryKey: categoryKeys.detail(id) });
      queryClient.invalidateQueries({ queryKey: categoryKeys.lists() });
      queryClient.invalidateQueries({ queryKey: bouquetKeys.all });
    },
  });
}

export function useCreateCategory() {
  const queryClient = useQueryClient();
  return useMutation<Category, Error, CreateCategoryDto>({
    mutationFn: (dto) => categoryService.create({
      name: dto.name,
      isActive: dto.isActive,
      slug: dto.slug || undefined,
      description: dto.description || undefined,
      imageUrl: dto.imageUrl || undefined,
    }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: categoryKeys.lists() });
      queryClient.invalidateQueries({ queryKey: bouquetKeys.all });
    },
  });
}

export function useUpdateCategory() {
  const queryClient = useQueryClient();
  return useMutation<
    Category,
    Error,
    // Le lien n'est envoyé que s'il a changé
    { id: string; dto: Omit<UpdateCategoryDto, "slug"> & { slug?: string } }
  >({
    mutationFn: ({ id, dto }) => categoryService.update(id, {
      name: dto.name,
      slug: dto.slug || undefined,
      description: dto.description,
      imageUrl: dto.imageUrl || undefined,
    }),
    onSuccess: (updated) => {
      queryClient.setQueryData(categoryKeys.detail(updated.id), updated);
      queryClient.invalidateQueries({ queryKey: categoryKeys.lists() });
      queryClient.invalidateQueries({ queryKey: bouquetKeys.all });
    },
  });
}
