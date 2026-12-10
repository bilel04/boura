import { api } from "@/lib/api/axios";
import type {
  Category,
  BouquetSummary,
  DeactivateCheck,
} from "@/types/category";

const BASE = "/admin/categories";

export const categoryService = {
  async getAll(): Promise<Category[]> {
    const { data } = await api.get<Category[]>(BASE);
    return data;
  },

  async getById(id: string): Promise<Category> {
    const { data } = await api.get<Category>(`${BASE}/${id}`);
    return data;
  },

  async getBouquets(id: string): Promise<BouquetSummary[]> {
    const { data } = await api.get<BouquetSummary[]>(`${BASE}/${id}/bouquets`);
    return data;
  },

  async checkDeactivate(id: string): Promise<DeactivateCheck> {
    const { data } = await api.get<DeactivateCheck>(
      `${BASE}/${id}/deactivate-check`,
    );
    return data;
  },

  async activate(id: string): Promise<Category> {
    const { data } = await api.patch<Category>(`${BASE}/${id}/activate`);
    return data;
  },

  async remove(id: string): Promise<{ message: string }> {
    const { data } = await api.delete<{ message: string }>(`${BASE}/${id}`);
    return data;
  },

  async create(dto: {
    name: string;
    isActive?: boolean;
    slug?: string;
    description?: string;
    imageUrl?: string;
  }): Promise<Category> {
    const { data } = await api.post<Category>(BASE, dto);
    return data;
  },

  async update(
    id: string,
    dto: { name: string; slug?: string; description?: string; imageUrl?: string },
  ): Promise<Category> {
    const { data } = await api.patch<Category>(`${BASE}/${id}`, dto);
    return data;
  },
};
