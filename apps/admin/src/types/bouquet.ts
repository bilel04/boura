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
  /** Fiches à vérifier : vient de l'adresse, depuis le tableau de bord. */
  check?: BouquetCheck;
  /** Les bouquets qui portent cette couleur : vient de l'adresse, depuis les couleurs. */
  colorId?: string;
}

export type CatalogQuality = Schemas["CatalogQualityDto"];
export type BouquetCheck = keyof CatalogQuality;

export const BOUQUET_CHECK_LABELS: Record<BouquetCheck, string> = {
  photo: 'Photo manquante',
  description: 'Description courte',
  outOfStock: 'En rupture de stock',
  onRequest: 'Prix sur demande',
};

export const DEFAULT_BOUQUET_FILTERS: BouquetFilters = {
  search: '',
  status: undefined,
  categoryId: undefined,
  sortBy: 'created_at',
  order: 'DESC',
};

export const BOUQUET_STATUS_CONFIG: Record<BouquetStatus, { label: string }> = {
  available: { label: 'Disponible' },
  on_order: { label: 'Sur commande' },
  out_of_stock: { label: 'Rupture' },
  retired: { label: 'Retiré' },
};


// ─── Bouquet Search (autocomplete) ───────────────────────────────────────────

export type BouquetSearchResult = Schemas['BouquetSearchItemDto'];
export type BouquetSearchResponse = Schemas['BouquetSearchResponseDto'];
