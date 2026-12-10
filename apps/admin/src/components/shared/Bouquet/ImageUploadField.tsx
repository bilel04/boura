"use client";

import { useRef, useState } from "react";
import Image from "next/image";
import { Upload, Loader2, X, Check } from "lucide-react";
import { toast } from "sonner";
import { cn } from "@/lib/utils";
import { useImageUpload } from "@/hooks/useImageUpload";
import type { MediaBucket } from "@/services/media";

interface ImageUploadFieldProps {
  readonly value?: string;
  readonly onChange: (url: string) => void;
  readonly onClear: () => void;
  readonly bucket?: MediaBucket;
  readonly folder?: string;
}

export function ImageUploadField({
  value,
  onChange,
  onClear,
  bucket,
  folder,
}: ImageUploadFieldProps) {
  const inputRef = useRef<HTMLInputElement>(null);
  const [isDragging, setIsDragging] = useState(false);
  const [localPreview, setLocalPreview] = useState<string | null>(null);
  const [pendingFile, setPendingFile] = useState<File | null>(null);

  const { upload, isUploading, progress, error } = useImageUpload({
    bucket,
    folder,
  });

  function handleFile(file: File) {
    if (!file.type.startsWith("image/")) return;
    if (localPreview) URL.revokeObjectURL(localPreview);
    setPendingFile(file);
    setLocalPreview(URL.createObjectURL(file));
  }

  function handleDrop(e: React.DragEvent) {
    e.preventDefault();
    setIsDragging(false);
    const file = e.dataTransfer.files[0];
    if (file) handleFile(file);
  }

  async function handleConfirm() {
    if (!pendingFile) return;
    const result = await upload(pendingFile);
    if (localPreview) URL.revokeObjectURL(localPreview);
    setLocalPreview(null);
    setPendingFile(null);
    onChange(result.url);
    toast.success("Image téléchargée avec succès");
  }

  function handleCancelPending() {
    if (localPreview) URL.revokeObjectURL(localPreview);
    setLocalPreview(null);
    setPendingFile(null);
  }

  function handleClear() {
    if (localPreview) URL.revokeObjectURL(localPreview);
    setLocalPreview(null);
    setPendingFile(null);
    onClear();
  }

  return (
    <div className="space-y-2">
      {value && (
        /* ── Thumbnail après upload réussi ─────────────────────────── */
        <div
          className="relative rounded-xl overflow-hidden border border-gray-200 bg-gray-100"
          style={{ animation: "fade-in-scale 0.3s ease both" }}
        >
          <div className="w-full h-44 flex items-center justify-center bg-gray-100">
            <Image
              src={value}
              alt="Aperçu"
              width={400}
              height={176}
              className="w-full h-44 object-contain"
            />
          </div>
          <button
            type="button"
            onClick={handleClear}
            className="absolute top-2 right-2 rounded-full bg-white/90 p-1.5 shadow hover:bg-white transition-colors"
          >
            <X className="h-4 w-4 text-gray-600" />
          </button>
        </div>
      )}
      {!value && isUploading && (
        /* ── Upload en cours ───────────────────────────────────────── */
        <div className="w-full h-44 rounded-xl border-2 border-dashed border-[#277475] bg-[#eaf1ec]/50 flex flex-col items-center justify-center gap-2">
          <Loader2 className="h-6 w-6 text-[#277475] animate-spin" />
          <span className="text-xs text-gray-500">
            {progress === "compressing"
              ? "Optimisation..."
              : "Upload en cours..."}
          </span>
          <div className="flex gap-1.5">
            <span
              className={cn(
                "h-1.5 w-1.5 rounded-full transition-colors",
                progress === "compressing" ? "bg-[#277475]" : "bg-gray-300",
              )}
            />
            <span
              className={cn(
                "h-1.5 w-1.5 rounded-full transition-colors",
                progress === "uploading" ? "bg-[#277475]" : "bg-gray-300",
              )}
            />
          </div>
        </div>
      )}
      {!value && !isUploading && pendingFile && (
        /* ── Preview local en attente de confirmation ──────────────── */
        <div
          className="relative rounded-xl overflow-hidden border-2 border-dashed border-[#277475] bg-gray-100"
          style={{ animation: "fade-in-scale 0.3s ease both" }}
        >
          <div className="w-full h-44 flex items-center justify-center bg-gray-100">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src={localPreview!}
              alt="Aperçu"
              className="w-full h-44 object-contain"
            />
          </div>
          <button
            type="button"
            onClick={handleCancelPending}
            className="absolute top-2 right-2 rounded-full bg-white/90 p-1.5 shadow hover:bg-white transition-colors"
          >
            <X className="h-4 w-4 text-gray-600" />
          </button>
        </div>
      )}
      {!value && !isUploading && !pendingFile && (
        /* ── Drop zone ─────────────────────────────────────────────── */
        <button
          type="button"
          onClick={() => inputRef.current?.click()}
          onDragOver={(e) => {
            e.preventDefault();
            setIsDragging(true);
          }}
          onDragLeave={() => setIsDragging(false)}
          onDrop={handleDrop}
          className={cn(
            "flex min-h-28 w-full flex-col items-center justify-center gap-1.5 rounded-t-[3rem] rounded-b-xl border border-dashed border-herbier-field p-3 text-primary transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring",
            isDragging
              ? "border-primary bg-[var(--secondary-container)]"
              : "bg-[color-mix(in_srgb,var(--secondary-container)_40%,var(--card))] hover:border-primary",
          )}
        >
          <Upload aria-hidden className="size-5" />
          <span className="text-sm font-semibold">Ajouter une photo</span>
          <span className="text-xs text-muted-foreground">
            JPG, PNG ou WebP
          </span>
        </button>
      )}

      {/* Bouton Confirmer — visible uniquement quand une image est en attente */}
      {pendingFile && !isUploading && (
        <button
          type="button"
          onClick={handleConfirm}
          className="w-full flex items-center justify-center gap-2 py-2 rounded-xl bg-[#277475] hover:bg-[#234d32] text-white text-sm font-medium transition-colors"
          style={{ animation: "fade-in-up 0.2s ease both" }}
        >
          <Check className="h-4 w-4" />
          Confirmer la photo
        </button>
      )}

      {error && <p className="text-xs text-red-500">{error}</p>}

      <input
        ref={inputRef}
        type="file"
        accept="image/*"
        className="hidden"
        onChange={(e) => {
          const file = e.target.files?.[0];
          if (file) handleFile(file);
          e.target.value = "";
        }}
      />
    </div>
  );
}
