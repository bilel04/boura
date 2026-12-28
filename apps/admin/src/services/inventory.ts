
import type { Schemas, paths } from "@boura/api-types";
import { api } from "@/lib/api/axios";
import type {
    CreateInventoryItemDto,
    UpdateInventoryItemDto
} from "@/schemas/inventory.schema";
import type { InventoryItem, InventoryStats, PaginatedInventory, StockMovement } from "@/types/inventory";

// ─── Request / Response types (aligned with NestJS backend) ─────────────────

export type QueryProductsParams = NonNullable<
  paths["/api/admin/products"]["get"]["parameters"]["query"]
>;

export type UpdateStockPayload = Schemas["UpdateStockDto"];

// ─── Base path ───────────────────────────────────────────────────────────────

const BASE = "/admin/products";

// ─── Service ─────────────────────────────────────────────────────────────────

export const inventoryService = {
  /**
   * GET /admin/products
   * Liste paginée avec filtres optionnels
   */
  async getAll(params?: QueryProductsParams): Promise<PaginatedInventory> {
    const { data } = await api.get<PaginatedInventory>(BASE, { params });
    return data;
  },

  /**
   * GET /admin/products (sans query params → liste simple)
   * Retourne tous les produits sans pagination
   */
  async getAllSimple(): Promise<InventoryItem[]> {
    const { data } = await api.get<InventoryItem[]>(BASE);
    return data;
  },

  /**
   * GET /admin/products/low-stock
   * Articles dont le stock <= seuil d'alerte
   */
  async getLowStock(): Promise<InventoryItem[]> {
    const { data } = await api.get<InventoryItem[]>(`${BASE}/low-stock`);
    return data;
  },

  /**
   * GET /admin/products/stats
   * Valeur totale + compteur stock faible
   */
  async getStats(): Promise<InventoryStats> {
    const { data } = await api.get<InventoryStats>(`${BASE}/stats`);
    return data;
  },

  async getUnits(): Promise<string[]> {
    const { data } = await api.get<string[]>(`${BASE}/units`);
    return data;
  },

  async addUnit(name: string): Promise<string[]> {
    const { data } = await api.post<string[]>(`${BASE}/units`, { name });
    return data;
  },

  async removeUnit(unit: string): Promise<string[]> {
    const { data } = await api.delete<string[]>(`${BASE}/units/${encodeURIComponent(unit)}`);
    return data;
  },

  /**
   * GET /admin/products/:id
   */
  async getMovements(id: string): Promise<StockMovement[]> {
    const { data } = await api.get<StockMovement[]>(`${BASE}/${id}/movements`);
    return data;
  },

  async getById(id: string): Promise<InventoryItem> {
    const { data } = await api.get<InventoryItem>(`${BASE}/${id}`);
    return data;
  },

  /**
   * POST /admin/products
   */
  async create(dto: CreateInventoryItemDto): Promise<InventoryItem> {
    const { data } = await api.post<InventoryItem>(BASE, dto);
    return data;
  },

  /**
   * PATCH /admin/products/:id
   */
  async update(id: string, dto: UpdateInventoryItemDto): Promise<InventoryItem> {
    const { data } = await api.patch<InventoryItem>(`${BASE}/${id}`, dto);
    return data;
  },

  /**
   * PATCH /admin/products/:id/stock
   * Opérations: SET (valeur absolue) | ADD (ajout) | SUBTRACT (retrait)
   */
  async updateStock(
    id: string,
    payload: UpdateStockPayload
  ): Promise<InventoryItem> {
    const { data } = await api.patch<InventoryItem>(
      `${BASE}/${id}/stock`,
      payload
    );
    return data;
  },

  /**
   * DELETE /admin/products/:id
   * Soft delete → isAvailable = false
   */
  async remove(id: string): Promise<{ message: string }> {
    const { data } = await api.delete<{ message: string }>(`${BASE}/${id}`);
    return data;
  },
};