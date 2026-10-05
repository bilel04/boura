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
  /** Bouquets disponibles ; renvoyé par la liste, pas par `/categories/:slug`. */
  bouquetCount?: number;
  /** Plus petit prix parmi ces bouquets, `null` si aucun prix n'est connu. */
  minPrice?: number | null;
}

export function useCategories() {
  return useQuery({
    queryKey: ["categories"],
    queryFn: () => get<Category[]>("/categories"),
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
