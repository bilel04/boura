import { bouquetsService } from "@/services/orders";
import { useInfiniteQuery } from "@tanstack/react-query";

export const bouquetKeys = {
  search: (q: string) => ["bouquets", "search", q] as const,
};

export function useBouquetSearch(q: string) {
  return useInfiniteQuery({
    queryKey: bouquetKeys.search(q),
    queryFn: ({ pageParam }) => bouquetsService.search(q, pageParam as number),
    initialPageParam: 1,
    getNextPageParam: (lastPage) =>
      lastPage.pagination.hasMore
        ? lastPage.pagination.page + 1
        : undefined,
    enabled: q.length >= 2,
  });
}
