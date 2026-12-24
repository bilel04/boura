import type { Schemas } from '@boura/api-types';

export type BouquetStatus = Schemas['BouquetStatus'];

export const PAGE_SIZE_BOUQUET = 10;

export type Bouquet = Schemas['AdminBouquetDto'];
export type BouquetCategory = Schemas['CategoryDto'];
export type BouquetComposition = Schemas['AdminCompositionDto'];
export type PaginatedBouquets = Schemas['PaginatedAdminBouquetsDto'];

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

export type BouquetSearchResult = Schemas['BouquetSearchItemDto'];
export type BouquetSearchResponse = Schemas['BouquetSearchResponseDto'];
