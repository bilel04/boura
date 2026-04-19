export type InventoryCategory =
  | "all"
  | "fresh_flowers"
  | "greenery"
  | "vases"
  | "packaging";

export type StockStatus = "in_stock" | "low_stock" | "out_of_stock";

export type SortOption = "stock_level" | "name" | "price" | "category";

export interface InventoryItem {
  id: string;
  name: string;
  description: string;
  category: Exclude<InventoryCategory, "all">;
  stockQuantity: number;
  maxStock: number;
  price: number;
  status: StockStatus;
}

export interface InventoryFilters {
  category: InventoryCategory;
  sortBy: SortOption;
  search: string;
}

export interface InventoryStats {
  totalValue: number;
  lowStockCount: number;
  totalItems: number;
}

// ─── Aligned with NestJS Product entity ──────────────────────────────────────

export type StockOperation = "SET" | "ADD" | "SUBTRACT";

/**
 * Mirrors the NestJS Product entity fields (camelCase after TypeORM mapping)
 */
export interface InventoryItem {
  id: string;
  name: string;
  description: string;
  category: Exclude<InventoryCategory, "all">;
  stockQuantity: number;
  stockAlertThreshold: number;
  maxStock: number;
  unitPrice: number;
  isAvailable: boolean;
  status: StockStatus;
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
  category: InventoryCategory;
  sortBy: SortOption;
  search: string;
}