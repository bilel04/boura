import { useQuery } from "@tanstack/react-query";
import { get } from "@/lib/api/client";

export interface Category {
  id: string;
  name: string;
  slug: string;
  description: string | null;
  imageUrl: string | null;
  displayOrder: number;
  isActive: boolean;
  createdAt: string;
  updatedAt: string;
}

/** Catégorie telle que la renvoie la liste `/categories` (pas `/categories/:slug`). */
export interface CategoryListItem extends Category {
  /** Nombre de bouquets disponibles. */
  bouquetCount: number;
  /** Plus petit prix parmi ces bouquets, `null` si aucun prix n'est connu. */
  minPrice: number | null;
}

// `fresh` : relire la liste à chaque arrivée sur la page, même si l'en-tête l'a
// déjà mise en cache. Les compteurs suivent alors l'état réel des bouquets.
export function useCategories({ fresh = false }: { fresh?: boolean } = {}) {
  return useQuery({
    queryKey: ["categories"],
    queryFn: () => get<CategoryListItem[]>("/categories"),
    ...(fresh && { refetchOnMount: "always" as const }),
  });
}

export function useCategoryBySlug(slug: string) {
  return useQuery({
    queryKey: ["category", slug],
    queryFn: async () => {
      try {
        return await get<Category>(`/categories/${slug}`);
      } catch (err) {
        throw err;
      }
    },
    enabled: !!slug,
    retry: false, // Pas de retry sur 404
  });
}
