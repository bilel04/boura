import { api } from "@/lib/api/axios";
import type {
  CreateBouquetDto,
  UpdateBouquetDto,
} from "@/schemas/bouquet.schema";
import {
  PaginatedBouquets,
  Bouquet,
  BouquetSearchResponse,
  CatalogQuality,
} from "@/types/bouquet";

const BASE = "/admin/bouquets";

export const bouquetService = {
  async getAll(
    params?: Record<string, string | number | undefined>,
  ): Promise<PaginatedBouquets> {
    const { data } = await api.get<PaginatedBouquets>(BASE, { params });
    return data;
  },

  async quality(): Promise<CatalogQuality> {
    const { data } = await api.get<CatalogQuality>(`${BASE}/quality`);
    return data;
  },

  async getById(id: string): Promise<Bouquet> {
    const { data } = await api.get<Bouquet>(`${BASE}/${id}`);
    return data;
  },

  async create(dto: CreateBouquetDto): Promise<Bouquet> {
    const { data } = await api.post<Bouquet>(BASE, dto);
    return data;
  },

  async update(id: string, dto: UpdateBouquetDto): Promise<Bouquet> {
    const { data } = await api.patch<Bouquet>(`${BASE}/${id}`, dto);
    return data;
  },

  async remove(id: string): Promise<{ message: string }> {
    const { data } = await api.delete<{ message: string }>(`${BASE}/${id}`);
    return data;
  },

  async search(q: string, page: number): Promise<BouquetSearchResponse> {
    const { data } = await api.get<BouquetSearchResponse>(`${BASE}/search`, {
      params: { q, page, limit: 10 },
    });
    return data;
  },
};
