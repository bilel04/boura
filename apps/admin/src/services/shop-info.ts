import { api } from "@/lib/api/axios";
import type { ShopInfo, UpdateShopInfoDto } from "@/types/shop-info";

const BASE = "/admin/shop-info";

export const shopInfoService = {
  async get(): Promise<ShopInfo> {
    const { data } = await api.get<ShopInfo>(BASE);
    return data;
  },

  async update(dto: UpdateShopInfoDto): Promise<ShopInfo> {
    const { data } = await api.patch<ShopInfo>(BASE, dto);
    return data;
  },
};
