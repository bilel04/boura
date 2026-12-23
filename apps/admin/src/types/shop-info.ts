import type { Schemas } from "@boura/api-types";

export type ShopInfo = Schemas["ShopInfoDto"];
export type ShopInfoKey = keyof ShopInfo;
/** Un champ vide rétablit la valeur par défaut. */
export type UpdateShopInfoDto = Schemas["UpdateShopInfoDto"];
