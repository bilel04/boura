import type { Schemas } from '@boura/api-types';
import type { BouquetStatus } from './bouquet';

export const PAGE_SIZE_CATEGORY = 12;

export type Category = Schemas['CategoryWithCountDto'];
export type BouquetSummary = Schemas['BouquetSummaryDto'];
export type DeactivateCheck = Schemas['DeactivateCheckDto'];

export type CategorySortKey =
  | 'name:ASC'
  | 'name:DESC'
  | 'bouquetCount:DESC'
  | 'bouquetCount:ASC';

export interface CategoryFilters {
  search: string;
  sort: CategorySortKey;
}

export const DEFAULT_CATEGORY_FILTERS: CategoryFilters = {
  search: '',
  sort: 'name:ASC',
};

export type ViewMode = 'grid' | 'list';

export const BOUQUET_STATUS_CONFIG: Record<
  BouquetStatus,
  { label: string; bgColor: string; textColor: string }
> = {
  available: {
    label: 'Disponible',
    bgColor: 'bg-green-50',
    textColor: 'text-green-700',
  },
  on_order: {
    label: 'Sur commande',
    bgColor: 'bg-yellow-50',
    textColor: 'text-yellow-700',
  },
  out_of_stock: {
    label: 'Rupture',
    bgColor: 'bg-red-50',
    textColor: 'text-red-600',
  },
  retired: {
    label: 'Retiré',
    bgColor: 'bg-gray-100',
    textColor: 'text-gray-700',
  },
};
