import { type MediaBucket, type UploadedFileResponse, mediaService } from "@/services/media";
import { useState } from "react";

// ─── Canvas compression ───────────────────────────────────────────────────────

interface CompressOptions {
  maxWidth?: number; // px — default 1200
  maxHeight?: number; // px — default 1200
  quality?: number; // 0-1 — default 0.82
  mimeType?: string; // default image/webp
}

async function compressImage(
  file: File,
  options: CompressOptions = {},
): Promise<File> {
  const {
    maxWidth = 1200,
    maxHeight = 1200,
    quality = 0.82,
    mimeType = "image/webp",
  } = options;

  return new Promise((resolve, reject) => {
    const img = new globalThis.Image();
    const objectUrl = URL.createObjectURL(file);

    img.onload = () => {
      URL.revokeObjectURL(objectUrl);

      // Calcul des dimensions en conservant le ratio
      let { width, height } = img;
      if (width > maxWidth || height > maxHeight) {
        const ratio = Math.min(maxWidth / width, maxHeight / height);
        width = Math.round(width * ratio);
        height = Math.round(height * ratio);
      }

      const canvas = document.createElement("canvas");
      canvas.width = width;
      canvas.height = height;

      const ctx = canvas.getContext("2d");
      if (!ctx) return reject(new Error("Canvas context unavailable"));

      ctx.drawImage(img, 0, 0, width, height);

      canvas.toBlob(
        (blob) => {
          if (!blob) return reject(new Error("Compression échouée"));
          const ext = mimeType === "image/webp" ? "webp" : "jpg";
          const compressed = new File(
            [blob],
            file.name.replace(/\.[^/.]+$/, `.${ext}`),
            { type: mimeType },
          );
          resolve(compressed);
        },
        mimeType,
        quality,
      );
    };

    img.onerror = () => {
      URL.revokeObjectURL(objectUrl);
      reject(new Error("Impossible de lire l'image"));
    };

    img.src = objectUrl;
  });
}

// ─── Hook ─────────────────────────────────────────────────────────────────────

interface UseImageUploadReturn {
  upload: (file: File) => Promise<UploadedFileResponse>;
  isUploading: boolean;
  progress: "idle" | "compressing" | "uploading";
  error: string | null;
}

interface UseImageUploadOptions {
  bucket?: MediaBucket;
  folder?: string;
}

export function useImageUpload(options: UseImageUploadOptions = {}): UseImageUploadReturn {
  const { bucket = "bouquets", folder = "bouquets" } = options;

  const [isUploading, setIsUploading] = useState(false);
  const [progress, setProgress] = useState<
    "idle" | "compressing" | "uploading"
  >("idle");
  const [error, setError] = useState<string | null>(null);

  async function upload(file: File): Promise<UploadedFileResponse> {
    setIsUploading(true);
    setError(null);

    try {
      setProgress("compressing");
      const compressed = await compressImage(file);

      setProgress("uploading");
      const result = await mediaService.upload(compressed, bucket, folder);
      return result;
    } catch (err) {
      const msg =
        err instanceof Error ? err.message : "Erreur lors de l'upload";
      setError(msg);
      throw err;
    } finally {
      setIsUploading(false);
      setProgress("idle");
    }
  }

  return { upload, isUploading, progress, error };
}
