import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { shopInfoService } from "@/services/shop-info";
import type { ShopInfo, UpdateShopInfoDto } from "@/types/shop-info";

export const shopInfoKeys = {
  all: ["shop-info"] as const,
};

export function useShopInfo() {
  return useQuery<ShopInfo>({
    queryKey: shopInfoKeys.all,
    queryFn: () => shopInfoService.get(),
  });
}

export function useUpdateShopInfo() {
  const queryClient = useQueryClient();
  return useMutation<ShopInfo, Error, UpdateShopInfoDto>({
    mutationFn: (dto) => shopInfoService.update(dto),
    onSuccess: (updated) => {
      queryClient.setQueryData(shopInfoKeys.all, updated);
    },
  });
}
