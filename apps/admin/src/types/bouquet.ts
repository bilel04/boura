import type { ColorSwatch } from '@/types/color';

export type BouquetStatus ='available' | 'on_order' | 'out_of_stock' | 'retired';

export const PAGE_SIZE_BOUQUET = 10;

export interface BouquetCategory {
  id: string;
  name: string;
  slug: string;
}

export interface BouquetComposition {
  id: string;
  productId: string;
  quantity: number;
  product: {
    id: string;
    name: string;
    price: number;
  };
}

export interface Bouquet {
  id: string;
  name: string;
  description: string;
  price?: number;
  // Prix d'origine (barré) et étiquette libre
  compareAtPrice?: number | null;
  badge?: string | null;
  effectivePrice?: number;
  calculatedPrice?: number;
  status: BouquetStatus;
  // Interrupteur « Livrable le jour même » ; le client ne voit le badge qu'avant l'heure limite
  sameDayDelivery: boolean;
  isFeatured: boolean;
  category: BouquetCategory;
  categoryId: string;
  colors?: ColorSwatch[];
  compositions: BouquetComposition[];
  images?: {
    main?: string;
    gallery?: string[];
    thumbnail?: string;
  };
  createdAt: string;
  updatedAt: string;
}

export interface PaginatedBouquets {
  data: Bouquet[];
  total: number;
  page: number;
  limit: number;
  totalPages: number;
}

export interface BouquetFilters {
  search: string;
  status?: BouquetStatus;
  categoryId?: string;
  sortBy: 'name' | 'price' | 'created_at';
  order: 'ASC' | 'DESC';
}

export const DEFAULT_BOUQUET_FILTERS: BouquetFilters = {
  search: '',
  status: undefined,
  categoryId: undefined,
  sortBy: 'created_at',
  order: 'DESC',
};

export const BOUQUET_STATUS_CONFIG: Record<
  BouquetStatus,
  { label: string; dotColor: string; bgColor: string; textColor: string }
> = {
  available: {
    label: 'Disponible',
    dotColor: 'bg-green-500',
    bgColor: 'bg-green-50',
    textColor: 'text-green-700',
  },
  on_order: {
    label: 'Sur commande',
    dotColor: 'bg-yellow-400',
    bgColor: 'bg-yellow-50',
    textColor: 'text-yellow-700',
  },
  out_of_stock: {
    label: 'Rupture',
    dotColor: 'bg-red-500',
    bgColor: 'bg-red-50',
    textColor: 'text-red-600',
  },
  retired: {
    label: 'Retiré',
    dotColor: 'bg-gray-500',
    bgColor: 'bg-gray-100',
    textColor: 'text-gray-700',
  },
};


// ─── Bouquet Search (autocomplete) ───────────────────────────────────────────

export interface BouquetSearchResult {
  id: string;
  name: string;
  calculatedPrice: number;
  thumbnail: string | null;
}

export interface BouquetSearchResponse {
  data: BouquetSearchResult[];
  pagination: {
    page: number;
    limit: number;
    total: number;
    hasMore: boolean;
  };
}