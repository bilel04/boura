import type { Schemas } from "@boura/api-types";
import { useQuery } from "@tanstack/react-query";
import { get } from "@/lib/api/client";

/** Catégorie telle que la renvoie la liste `/categories`. */
export type CategoryListItem = Schemas["PublicCategoryDto"];

// `fresh` : relire la liste à chaque arrivée sur la page, même si l'en-tête l'a
// déjà mise en cache. Les compteurs suivent alors l'état réel des bouquets.
export function useCategories({ fresh = false }: { fresh?: boolean } = {}) {
  return useQuery({
    queryKey: ["categories"],
    queryFn: () => get<CategoryListItem[]>("/categories"),
    ...(fresh && { refetchOnMount: "always" as const }),
  });
}
