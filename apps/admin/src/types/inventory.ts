export type InventoryCategory =
  | "all"
  | "fresh_flowers"
  | "greenery"
  | "vases"
  | "packaging";

export type StockStatus = "in_stock" | "low_stock" | "out_of_stock";

export type SortOption = "stock_level" | "name" | "price";

export type SortOrder = "ASC" | "DESC";

// ─── Aligned with NestJS Product entity ──────────────────────────────────────

export type StockOperation = "SET" | "ADD" | "SUBTRACT";

export type UnitType = "TIGE" | "BOUQUET" | "PIECE" | "PAPIER";

/**
 * Mirrors the NestJS Product entity fields (camelCase after TypeORM mapping)
 */
export interface InventoryItem {
  id: string;
  name: string;
  description?: string;
  category: Exclude<InventoryCategory, "all">;
  stockQuantity: number;
  stockAlertThreshold: number;
  maxStock?: number | null;
  price: number;
  isAvailable: boolean;
  status: StockStatus;
  unit: UnitType | "piece" | "stem" | "bunch";
  createdAt: string;
  updatedAt: string;
}

/**
 * Mirrors PaginatedProducts from NestJS ProductsService
 */
export interface PaginatedInventory {
  data: InventoryItem[];
  total: number;
  page: number;
  limit: number;
  totalPages: number;
}

export interface InventoryStats {
  totalValue: number;
  lowStockCount: number;
  totalItems: number;
}

export interface InventoryFilters {
  sortBy: SortOption;
  search: string;
  order: SortOrder;
  available?: boolean;
  lowStock?: boolean;
  stockStatus?: "low_stock" | "out_of_stock";
  unit?: UnitType;
  minPrice?: number;
  maxPrice?: number;
}

export const DEFAULT_FILTERS: InventoryFilters = {
  search: "",
  sortBy: "stock_level",
  order: "ASC",
  available: undefined,
  lowStock: undefined,
  minPrice: undefined,
  maxPrice: undefined,
};

/** Retourne true si au moins un filtre actif autre que search/sort */
export function hasActiveFilters(filters: InventoryFilters): boolean {
  return (
    filters.available !== undefined ||
    filters.lowStock === true ||
    filters.stockStatus !== undefined ||
    filters.unit !== undefined ||
    filters.minPrice !== undefined ||
    filters.maxPrice !== undefined
  );
}

/** Compte le nombre de filtres actifs (pour badge) */
export function countActiveFilters(filters: InventoryFilters): number {
  let count = 0;
  if (filters.available !== undefined) count++;
  if (filters.stockStatus || filters.lowStock === true) count++;
  if (filters.unit) count++;
  if (filters.minPrice !== undefined || filters.maxPrice !== undefined) count++;
  return count;
}

export const INVENTORY_UNITS = { TIGE: "Tige", BOUQUET: "Bouquet", PAPIER: "Papier", PIECE: "Pièce" } as const;

export function inventoryUnitLabel(unit: InventoryItem["unit"]) {
  if (unit === "piece") return INVENTORY_UNITS.PIECE;
  if (unit === "stem") return INVENTORY_UNITS.TIGE;
  if (unit === "bunch") return INVENTORY_UNITS.BOUQUET;
  return INVENTORY_UNITS[unit] ?? unit;
}

export interface StockMovement {
  id: string;
  movementType: "IN" | "OUT" | "ADJUSTMENT";
  previousQuantity: number;
  newQuantity: number;
  reason?: string;
  createdAt: string;
}
