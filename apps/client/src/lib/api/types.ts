export interface Product {
  id: string;
  name: string;
  description?: string;
  price: number;
  stockQuantity: number;
  unit: string;
  images?: string[];
  isAvailable: boolean;
  createdAt: string;
  updatedAt?: string;
}

export interface BouquetComposition {
  id: string;
  productId: string;
  quantity: number;
  product: Product;
}

export type BouquetStatus = 'available' | 'on_order' | 'out_of_stock';

export interface Bouquet {
  id: string;
  name: string;
  description: string;
  slug?: string;
  images?: {
    main?: string;
    gallery?: string[];
    thumbnail?: string;
  };
  isFeatured: boolean;
  status: BouquetStatus;
  isAvailable: boolean;
  categoryId: string;
  // Chargés par la fiche (GET /bouquets/slug/:slug), pas par la liste
  category?: { id: string; name: string; slug: string };
  colors?: { id: string; name: string; slug: string; hex: string }[];
  compositions: BouquetComposition[];
  price?: number;
  // Prix saisi, sinon somme des compositions. Calculé par l'API.
  effectivePrice?: number;
  // Prix d'origine à barrer et étiquette libre (« Vase offert »), réglés dans l'admin
  compareAtPrice?: number | string | null;
  badge?: string | null;
  // Vrai tant que le bouquet est annoncé pour une livraison le jour même. L'API le
  // calcule à chaque requête (heure limite comprise) : le client n'en garde aucune copie.
  deliverableToday?: boolean;
  createdAt: string;
  updatedAt?: string;
}

// DTOs pour les requests
export interface GetBouquetsParams {
  page?: number;
  limit?: number;
  search?: string;
  categories?: string[];
  minPrice?: number;
  maxPrice?: number;
  // Tranches "min-max" combinées en OU, bornes incluses : "60-99.99", "100-"
  priceRanges?: string[];
  // Uniquement les bouquets livrables le jour même ; absent = pas de filtre
  deliverableToday?: boolean;
  // Slugs de couleur combinés en OU ; un bouquet à deux couleurs suffit d'en avoir une
  colors?: string[];
  sortBy?:
    | "price_asc"
    | "price_desc"
    | "name_asc"
    | "name_desc"
    | "newest"
    // Les plus commandés ; l'API le traite comme "newest" tant que les commandes sont trop peu nombreuses
    | "popular";
}

// Filtres communs à la liste et aux facettes
export type GetBouquetFacetsParams = Pick<
  GetBouquetsParams,
  "search" | "categories" | "minPrice" | "maxPrice" | "priceRanges" | "deliverableToday" | "colors"
>;

// Couleur telle que le gérant la saisit : le nom, l'hexa et l'ordre viennent de l'API
export interface ColorFacet {
  id: string;
  name: string;
  slug: string;
  hex: string;
  count: number;
}

// Compteurs à côté de chaque filtre. Une catégorie absente de `categories` compte 0.
export interface BouquetFacets {
  categories: { id: string; count: number }[];
  // Les tranches viennent de l'API, avec leur libellé : `range` s'envoie tel quel
  // dans `priceRanges`.
  priceRanges: { range: string; label: string; count: number }[];
  // Bouquets livrables le jour même pour les autres filtres ; 0 après l'heure limite
  deliverableToday: number;
  // Couleurs actives portées par au moins un bouquet retenu, dans l'ordre d'affichage ;
  // vide tant qu'aucun bouquet n'a de couleur. Un bouquet à deux couleurs compte dans chacune.
  colors: ColorFacet[];
  // Vrai quand assez de commandes ont été passées pour que le tri "popular" ait un sens
  popularEnabled: boolean;
}

export interface PaginatedResponse<T> {
  data: T[];
  pagination: {
    page: number;
    limit: number;
    total: number;
    totalPages: number;
    hasMore: boolean;
  };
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

export interface OrderItem {
  productType: "BOUQUET" | "CUSTOM";
  bouquetId: string;
  bouquetName: string;
  bouquetImage?: string;
  quantity: number;
  unitPrice: number;
}

export interface CreateOrderDTO {
  customerName: string;
  customerEmail: string;
  customerPhone: string;
  deliveryAddress?: string;
  deliveryDate: string;
  deliveryTime?: string;
  deliveryType: DeliveryType;
  deliveryNotes?: string;
  deliveryZone?: string;
  items: OrderItem[];
}

export enum DeliveryType {
  MAGASIN = "MAGASIN",
  LIVRAISON = "LIVRAISON",
}

export enum OrderStatus {
  DRAFT= 'DRAFT',
  PENDING = "PENDING",
  CONFIRMED = "CONFIRMED",
  PREPARING = "PREPARING",
  READY = "READY",
  DELIVERED = "DELIVERED",
  CANCELLED = "CANCELLED",
}

export enum PaymentStatus {
  PENDING = "PENDING",
  PARTIAL = "PARTIAL",
  PAID = "PAID",
  FAILED = "FAILED",
  REFUNDED = "REFUNDED",
  CANCELLED = "CANCELLED",
}

export interface Order extends CreateOrderDTO {
  id: string;
  orderNumber: string;
  verificationToken: string;
  paymentStatus: PaymentStatus;
  status: OrderStatus;
  totalAmount: number;
  deliveryPrice: number;
  finalAmount: number;
  createdAt: string;
  updatedAt: string;
}

export type CheckoutStep = 1 | 2 | 3 | 4;

export interface CheckoutStepConfig {
  number: CheckoutStep;
  title: string;
  description: string;
}
