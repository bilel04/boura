import type { Schemas, paths } from "@boura/api-types";

// Les formes de l'API viennent de son contrat (`pnpm api:types`) : un champ se change
// dans le backend, jamais ici. Ne restent écrits à la main que les états propres à l'écran.
export type Product = Schemas["PublicProductDto"];
export type BouquetComposition = Schemas["PublicCompositionDto"];
export type BouquetStatus = Schemas["BouquetStatus"];
export type Bouquet = Schemas["PublicBouquetDto"];

// Paramètres de la liste et des facettes
export type GetBouquetsParams = NonNullable<paths["/api/bouquets"]["get"]["parameters"]["query"]>;
export type GetBouquetFacetsParams = NonNullable<
  paths["/api/bouquets/facets"]["get"]["parameters"]["query"]
>;

export type ColorFacet = Schemas["ColorFacetDto"];
export type BouquetFacets = Schemas["BouquetFacetsDto"];

export interface PaginatedResponse<T> {
  data: T[];
  pagination: Schemas["PaginationDto"];
}

// Types simplifiés pour l'affichage
export interface BouquetCardProps {
  id: string;
  name: string;
  description: string;
  price: number;
  imageUrl?: string;
  isFeatured: boolean;
  isAvailable: boolean;
  slug: string;
  // Prix d'origine barré, quand il dépasse `price`
  compareAtPrice?: number;
  badge?: string;
  isNew?: boolean;
  deliverableToday?: boolean;
}

export interface CheckoutFormData {
  // Informations personnelles
  firstName: string;
  lastName: string;
  email: string;
  phone: string;

  // Adresse de livraison
  address: string;
  city: string;
  postalCode: string;
  region: string;

  // Notes (optionnel)
  notes?: string;
}

export type OrderItem = Schemas["PublicOrderItemDto"];
export type CreateOrderDTO = Schemas["CreateOrderDto"];
export type Order = Schemas["PublicOrderDto"];
export type OrderLookup = Schemas["OrderLookupDto"];

// Valeurs utilisées à l'exécution. `satisfies` refuse la compilation si l'API en ajoute
// ou en retire une.
export const DeliveryType = {
  MAGASIN: "MAGASIN",
  LIVRAISON: "LIVRAISON",
} as const satisfies { [K in Schemas["DeliveryType"]]: K };
export type DeliveryType = Schemas["DeliveryType"];

export const OrderStatus = {
  DRAFT: "DRAFT",
  PENDING: "PENDING",
  AWAITING_PAYMENT: "AWAITING_PAYMENT",
  CONFIRMED: "CONFIRMED",
  PREPARING: "PREPARING",
  READY: "READY",
  DELIVERED: "DELIVERED",
  CANCELLED: "CANCELLED",
} as const satisfies { [K in Schemas["OrderStatus"]]: K };
export type OrderStatus = Schemas["OrderStatus"];

export type OrderCheck = Schemas["OrderCheckDto"];

export const PaymentStatus = {
  PENDING: "PENDING",
  PARTIAL: "PARTIAL",
  PAID: "PAID",
  FAILED: "FAILED",
  REFUNDED: "REFUNDED",
  CANCELLED: "CANCELLED",
} as const satisfies { [K in Schemas["PaymentStatus"]]: K };
export type PaymentStatus = Schemas["PaymentStatus"];

export type CheckoutStep = 1 | 2 | 3 | 4;

export interface CheckoutStepConfig {
  number: CheckoutStep;
  title: string;
  description: string;
}
