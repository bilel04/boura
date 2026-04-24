import { useState } from "react";
import { mediaService, type UploadedFileResponse } from "@/services/media";

interface UseImageUploadReturn {
  upload: (file: File) => Promise<UploadedFileResponse>;
  isUploading: boolean;
  error: string | null;
}

export function useImageUpload(): UseImageUploadReturn {
  const [isUploading, setIsUploading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function upload(file: File): Promise<UploadedFileResponse> {
    setIsUploading(true);
    setError(null);
    try {
      const result = await mediaService.upload(file, "bouquets", "bouquets");
      return result;
    } catch (err) {
      const msg =
        err instanceof Error ? err.message : "Erreur lors de l'upload";
      setError(msg);
      throw err;
    } finally {
      setIsUploading(false);
    }
  }

  return { upload, isUploading, error };
}
