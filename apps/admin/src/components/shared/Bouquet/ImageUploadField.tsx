"use client";

import { useRef, useState } from "react";
import Image from "next/image";
import { ImagePlus, Loader2, X } from "lucide-react";
import { cn } from "@/lib/utils";
import { useImageUpload } from "@/hooks/useImageUpload";

interface ImageUploadFieldProps {
  readonly value?: string; // URL actuelle
  readonly onChange: (url: string) => void;
  readonly onClear: () => void;
}

export function ImageUploadField({
  value,
  onChange,
  onClear,
}: ImageUploadFieldProps) {
  const inputRef = useRef<HTMLInputElement>(null);
  const [isDragging, setIsDragging] = useState(false);
  const { upload, isUploading, error } = useImageUpload();

  async function handleFile(file: File) {
    if (!file.type.startsWith("image/")) return;
    const result = await upload(file);
    onChange(result.url);
  }

  function handleDrop(e: React.DragEvent) {
    e.preventDefault();
    setIsDragging(false);
    const file = e.dataTransfer.files[0];
    if (file) handleFile(file);
  }

  return (
    <div className="space-y-2">
      {value ? (
        /* Preview */
        <div
          className="relative rounded-xl overflow-hidden border border-gray-200 bg-gray-50"
          style={{ animation: "fade-in-scale 0.3s ease both" }}
        >
          <Image
            src={value}
            alt="Aperçu"
            width={400}
            height={200}
            className="w-full h-44 object-cover"
          />
          <button
            type="button"
            onClick={onClear}
            className="absolute top-2 right-2 rounded-full bg-white/90 p-1.5 shadow hover:bg-white transition-colors"
          >
            <X className="h-4 w-4 text-gray-600" />
          </button>
        </div>
      ) : (
        /* Drop zone */
        <button
          type="button"
          onClick={() => inputRef.current?.click()}
          onDragOver={(e) => {
            e.preventDefault();
            setIsDragging(true);
          }}
          onDragLeave={() => setIsDragging(false)}
          onDrop={handleDrop}
          disabled={isUploading}
          className={cn(
            "w-full h-36 rounded-xl border-2 border-dashed flex flex-col items-center justify-center gap-2 transition-all",
            isDragging
              ? "border-[#2d5f3f] bg-[#eaf1ec]"
              : "border-gray-200 bg-gray-50 hover:border-[#2d5f3f] hover:bg-[#eaf1ec]/50",
            isUploading && "opacity-60 cursor-not-allowed",
          )}
        >
          {isUploading ? (
            <>
              <Loader2 className="h-6 w-6 text-[#2d5f3f] animate-spin" />
              <span className="text-xs text-gray-500">Upload en cours...</span>
            </>
          ) : (
            <>
              <ImagePlus className="h-6 w-6 text-gray-400" />
              <span className="text-xs text-gray-500">
                Glisser une image ou{" "}
                <span className="text-[#2d5f3f] font-medium">parcourir</span>
              </span>
              <span className="text-[10px] text-gray-400">
                JPG, PNG, WEBP — max 5 Mo
              </span>
            </>
          )}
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
