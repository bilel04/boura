import type { Schemas } from "@boura/api-types";
import { api } from "@/lib/api/axios";

export type MediaBucket = "bouquets" | "categories" | "products";

export type UploadedFileResponse = Schemas["UploadedFileResponseDto"];

export const mediaService = {
  async upload(
    file: File,
    bucket: MediaBucket,
    folder?: string,
  ): Promise<UploadedFileResponse> {
    const formData = new FormData();
    formData.append("file", file);
    formData.append("bucket", bucket);
    if (folder) formData.append("folder", folder);

    const { data } = await api.post<UploadedFileResponse>(
      "/media/upload",
      formData,
      { headers: { "Content-Type": "multipart/form-data" } },
    );
    return data;
  },
};
