export interface Product {
  id: string;
  name: string;
  description: string;
  price: number;
  stock_quantity: number;
  category_id: string;
  image_url?: string;
  is_active: boolean;
  created_at: string;
  updated_at: string;
}

export interface Category {
  id: string;
  name: string;
  slug: string;
  description?: string;
  display_order: number;
  is_active: boolean;
  created_at: string;
  updated_at: string;
}

export interface BouquetProduct {
  product_id: string;
  quantity: number;
  product: Product;
}

export interface Bouquet {
  id: string;
  name: string;
  description: string;
  slug: string;
  images?: {
    main?: string;
    gallery?: string[];
    thumbnail?: string;
  };
  is_featured: boolean;
  is_active: boolean;
  created_at: string;
  updated_at: string;
  products: BouquetProduct[];
  price: number;
  is_available: boolean;
}

// DTOs pour les requests
export interface GetBouquetsParams {
  page?: number;
  limit?: number;
  search?: string;
  categories?: string[];
  minPrice?: number;
  maxPrice?: number;
  sortBy?: "price_asc" | "price_desc" | "name_asc" | "name_desc" | "newest";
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
  deliveryPrice?: number;
  verificationToken?: string; // Pour vérification avant confirmation
  items: OrderItem[];
  totalAmount: number;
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
  paymentStatus: PaymentStatus;
  status: OrderStatus;
  subtotal: number;
  deliveryZone?: string;
  deliveryPrice: number;
  total: number;
  createdAt: string;
  updatedAt: string;
}

export type CheckoutStep = 1 | 2 | 3 | 4;

export interface CheckoutStepConfig {
  number: CheckoutStep;
  title: string;
  description: string;
}
