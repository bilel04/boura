export type ShopInfoKey = "openingAnnouncement" | "phone" | "email" | "address" | "hours" | "instagram" | "facebook";

export type ShopInfo = Record<ShopInfoKey, string>;

/** Un champ vide rétablit la valeur par défaut. */
export type UpdateShopInfoDto = Partial<Record<ShopInfoKey, string | null>>;
