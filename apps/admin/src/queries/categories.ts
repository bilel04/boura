import { api } from "@/lib/api/axios";
import { useQuery } from "@tanstack/react-query";

export interface Category {
  id: string;
  name: string;
  slug: string;
}

export const categoryKeys = {
  all: ["categories"] as const,
  list: () => [...categoryKeys.all, "list"] as const,
};

export function useCategories() {
  return useQuery<Category[]>({
    queryKey: categoryKeys.list(),
    queryFn: async () => {
      const { data } = await api.get<Category[]>("/admin/categories");
      return data;
    },
    staleTime: 5 * 60_000, // 5 min — rarement modifié
  });
}
