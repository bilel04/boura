import { api } from "@/lib/api/axios";
import type { AdminSettings, UpdateSettingsDto } from "@/types/settings";

const BASE = "/admin/settings";

export const settingsService = {
  async get(): Promise<AdminSettings> {
    const { data } = await api.get<AdminSettings>(BASE);
    return data;
  },

  async update(dto: UpdateSettingsDto): Promise<AdminSettings> {
    const { data } = await api.patch<AdminSettings>(BASE, dto);
    return data;
  },
};
