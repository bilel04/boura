import { api } from "@/lib/api/axios";
import type { Color, ColorSwatch } from "@/types/color";
import type { ColorDto } from "@/schemas/color.schema";

const BASE = "/admin/colors";

export const colorService = {
  // Toutes les couleurs, actives ou non, avec le nombre de bouquets
  async getAll(): Promise<Color[]> {
    const { data } = await api.get<Color[]>(BASE);
    return data;
  },

  // Couleurs actives uniquement : celles qu'un bouquet peut porter
  async getActive(): Promise<ColorSwatch[]> {
    const { data } = await api.get<ColorSwatch[]>("/colors");
    return data;
  },

  async create(dto: ColorDto): Promise<Color> {
    const { data } = await api.post<Color>(BASE, dto);
    return data;
  },

  async update(id: string, dto: ColorDto): Promise<Color> {
    const { data } = await api.patch<Color>(`${BASE}/${id}`, dto);
    return data;
  },

  async activate(id: string): Promise<Color> {
    const { data } = await api.patch<Color>(`${BASE}/${id}/activate`);
    return data;
  },

  async remove(id: string): Promise<{ message: string }> {
    const { data } = await api.delete<{ message: string }>(`${BASE}/${id}`);
    return data;
  },
};
