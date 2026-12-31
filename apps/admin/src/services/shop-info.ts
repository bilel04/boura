import { api } from "@/lib/api/axios";
import type { AdminShopInfo, UpdateShopInfoDto } from "@/types/shop-info";

const BASE = "/admin/shop-info";

export const shopInfoService = {
  async get(): Promise<AdminShopInfo> {
    const { data } = await api.get<AdminShopInfo>(BASE);
    return data;
  },

  async update(dto: UpdateShopInfoDto): Promise<AdminShopInfo> {
    const { data } = await api.patch<AdminShopInfo>(BASE, dto);
    return data;
  },
};
