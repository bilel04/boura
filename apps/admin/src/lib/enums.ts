/**
 * Valeurs d'énumération synchronisées avec les entités backend.
 * Toute modification ici doit être reflétée dans les entités NestJS correspondantes.
 */

// La carte n’est plus proposée ; les anciens encaissements la gardent
export const PAYMENT_METHODS = ["CASH", "VIREMENT", "D17", "MANDAT_POSTE", "CHEQUE", "WESTERN_UNION", "MONEYGRAM"] as const;
export type PaymentMethod = (typeof PAYMENT_METHODS)[number];

export const PAYMENT_STATUSES = ["PAID", "PARTIAL", "PENDING"] as const;
export type PaymentStatus = (typeof PAYMENT_STATUSES)[number];

export const PAYMENT_TYPES = ["DEPOSIT", "PAYMENT"] as const;
export type PaymentType = (typeof PAYMENT_TYPES)[number];

export const ORDER_SOURCES = ["PHONE", "MAGASIN", "FACEBOOK", "INSTAGRAM"] as const;
export type OrderSource = (typeof ORDER_SOURCES)[number];

export const DELIVERY_TYPES = ["LIVRAISON", "MAGASIN"] as const;
export type DeliveryType = (typeof DELIVERY_TYPES)[number];

export const SHOPS = ["MIDOUN", "HOUMT_SOUK"] as const;

export const ROLE_LABELS = { ADMIN: "Admin", FLEURISTE: "Fleuriste", COURIER: "Livreur" } as const;

export const PRODUCT_TYPES = ["BOUQUET", "CUSTOM"] as const;
export type ProductType = (typeof PRODUCT_TYPES)[number];
