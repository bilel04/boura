import { api } from "@/lib/api/axios";
import type { Schemas } from "@boura/api-types";

export type FailedJob = Schemas["FailedJobDto"];

export const jobsService = {
  async getFailed(): Promise<FailedJob[]> {
    const { data } = await api.get<FailedJob[]>("/admin/jobs/failed");
    return data;
  },

  async retry(id: string): Promise<void> {
    await api.post(`/admin/jobs/${id}/retry`);
  },
};
