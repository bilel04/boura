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
  image_url?: string;
  is_featured: boolean;
  is_active: boolean;
  created_at: string;
  updated_at: string;
  products: BouquetProduct[];
  total_price: number;
  is_available: boolean;
}

// DTOs pour les requests
export interface GetBouquetsParams {
  page?: number;
  limit?: number;
  featured?: boolean;
  search?: string;
  category?: string;
}

export interface PaginatedResponse<T> {
  data: T[];
  meta: {
    page: number;
    limit: number;
    total: number;
    totalPages: number;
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