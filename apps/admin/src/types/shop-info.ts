import type { Schemas } from "@boura/api-types";

export type ShopInfo = Schemas["ShopInfoDto"];
export type ShopInfoKey = keyof ShopInfo;
/** L'origine manque tant que l'API n'est pas à jour : l'écran s'en passe alors. */
export type AdminShopInfo = ShopInfo & Partial<Pick<Schemas["AdminShopInfoDto"], "sources" | "defaults">>;
/** Un champ vide rétablit la valeur par défaut. */
export type UpdateShopInfoDto = Schemas["UpdateShopInfoDto"];
