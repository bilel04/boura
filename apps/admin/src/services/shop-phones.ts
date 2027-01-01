import { api } from "@/lib/api/axios";
import type { Shop } from "@/types";
import type { Schemas } from "@boura/api-types";

/** Les numéros publiés sur le site : les seuls que le livreur a le droit de lire. */
export const shopPhonesService = {
  get: async (): Promise<Record<Shop, string>> => {
    const { data } = await api.get<Schemas["ShopInfoDto"]>("/shop-info");
    return { MIDOUN: data.phone, HOUMT_SOUK: data.houmtSoukPhone || data.phone };
  },
};
