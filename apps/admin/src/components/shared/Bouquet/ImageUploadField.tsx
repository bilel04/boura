"use client";

import { useEffect, useRef, useState } from "react";
import Image from "next/image";
import { Upload, Loader2, X, Check } from "lucide-react";
import { toast } from "sonner";
import { cn } from "@/lib/utils";
import { useImageUpload } from "@/hooks/useImageUpload";
import type { MediaBucket } from "@/services/media";
import { FieldError } from "@/components/shared/FieldError";

export type PhotoState = "empty" | "pending" | "uploading" | "done";

const BLOCKED = {
  pending: "Confirmez cette photo ou retirez-la avant de continuer.",
  uploading: "Attendez la fin de l’envoi de la photo.",
} as const;

interface ImageUploadFieldProps {
  readonly value?: string;
  readonly onChange: (url: string) => void;
  readonly onClear: () => void;
  readonly bucket?: MediaBucket;
  readonly folder?: string;
  /** Pour compter une photo non confirmée parmi les modifications. */
  readonly onStateChange?: (state: PhotoState) => void;
  /** Le fichier choisi, pas encore envoyé : l'aperçu le montre sans l'envoyer. */
  readonly onLocalPreview?: (url: string | null) => void;
  /** Augmente à chaque « Continuer » ou « Enregistrer » arrêté par la photo. */
  readonly blocked?: number;
}

export function ImageUploadField({
  value,
  onChange,
  onClear,
  bucket,
  folder,
  onStateChange,
  onLocalPreview,
  blocked = 0,
}: ImageUploadFieldProps) {
  const inputRef = useRef<HTMLInputElement>(null);
  const [isDragging, setIsDragging] = useState(false);
  const [localPreview, setLocalPreview] = useState<string | null>(null);
  const [pendingFile, setPendingFile] = useState<File | null>(null);

  const { upload, isUploading, progress, error } = useImageUpload({
    bucket,
    folder,
  });

  const state: PhotoState = value
    ? "done"
    : isUploading
      ? "uploading"
      : pendingFile
        ? "pending"
        : "empty";
  // Les arrêts antérieurs à la photo choisie ne la concernent pas
  const [seen, setSeen] = useState(blocked);
  const message =
    blocked > seen && (state === "pending" || state === "uploading")
      ? BLOCKED[state]
      : null;

  const addRef = useRef<HTMLButtonElement>(null);
  const confirmRef = useRef<HTMLButtonElement>(null);
  const removeRef = useRef<HTMLButtonElement>(null);
  const busyRef = useRef<HTMLDivElement>(null);
  // Après une action, le bouton utilisé disparaît : le focus suit la zone
  const moveFocus = useRef(false);

  const zone = useRef<HTMLDivElement>(null);

  function focusZone() {
    ({
      empty: addRef,
      pending: confirmRef,
      uploading: busyRef,
      done: removeRef,
    })[state].current?.focus();
  }

  useEffect(() => {
    onStateChange?.(state);
    if (!moveFocus.current) return;
    // Pendant l'envoi, la saisie a pu continuer ailleurs : on ne la reprend pas
    const active = document.activeElement;
    const elsewhere =
      !zone.current?.contains(active) &&
      active?.matches("input, textarea, select, button, a, [role=combobox]");
    if (!elsewhere) focusZone();
  }, [state]); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    onLocalPreview?.(localPreview);
  }, [localPreview]); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    if (blocked > seen) focusZone();
  }, [blocked]); // eslint-disable-line react-hooks/exhaustive-deps

  function handleFile(file: File) {
    if (!file.type.startsWith("image/")) return;
    moveFocus.current = true;
    setSeen(blocked);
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
    moveFocus.current = true;
    let result;
    try {
      result = await upload(pendingFile);
    } catch {
      // La photo reste à confirmer ; l'erreur s'affiche sous le champ
      return;
    }
    if (localPreview) URL.revokeObjectURL(localPreview);
    setLocalPreview(null);
    setPendingFile(null);
    onChange(result.url);
    toast.success("Image téléchargée avec succès");
  }

  function handleCancelPending() {
    moveFocus.current = true;
    if (localPreview) URL.revokeObjectURL(localPreview);
    setLocalPreview(null);
    setPendingFile(null);
  }

  function handleClear() {
    moveFocus.current = true;
    if (localPreview) URL.revokeObjectURL(localPreview);
    setLocalPreview(null);
    setPendingFile(null);
    onClear();
  }

  return (
    <div ref={zone} className="space-y-2">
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
            ref={removeRef}
            type="button"
            onClick={handleClear}
            aria-label="Retirer la photo"
            className="absolute top-2 right-2 flex size-11 items-center justify-center rounded-full bg-white/90 shadow hover:bg-white transition-colors focus-visible:outline-2 focus-visible:outline-ring"
          >
            <X className="h-4 w-4 text-gray-600" />
          </button>
        </div>
      )}
      {!value && isUploading && (
        /* ── Upload en cours ───────────────────────────────────────── */
        <div ref={busyRef} tabIndex={-1} role="status" className="w-full h-44 rounded-xl border-2 border-dashed border-[#277475] bg-[#eaf1ec]/50 flex flex-col items-center justify-center gap-2">
          <Loader2 className="h-6 w-6 text-[#277475] animate-spin" />
          <span className="text-xs text-gray-500">Envoi de la photo…</span>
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
            aria-label="Retirer la photo"
            className="absolute top-2 right-2 flex size-11 items-center justify-center rounded-full bg-white/90 shadow hover:bg-white transition-colors focus-visible:outline-2 focus-visible:outline-ring"
          >
            <X className="h-4 w-4 text-gray-600" />
          </button>
        </div>
      )}
      {!value && !isUploading && !pendingFile && (
        /* ── Drop zone ─────────────────────────────────────────────── */
        <button
          ref={addRef}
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
          ref={confirmRef}
          type="button"
          onClick={handleConfirm}
          className="w-full flex min-h-11 items-center justify-center gap-2 py-2 rounded-xl bg-[#277475] hover:bg-[#234d32] text-white text-sm font-medium transition-colors"
          style={{ animation: "fade-in-up 0.2s ease both" }}
        >
          <Check className="h-4 w-4" />
          Confirmer la photo
        </button>
      )}

      <FieldError>{message}</FieldError>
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
