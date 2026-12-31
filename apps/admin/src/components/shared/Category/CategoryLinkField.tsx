"use client";

import { Check, Copy, ExternalLink } from "lucide-react";
import { useEffect, useState } from "react";
import type { ChangeEvent, Ref } from "react";
import { FieldError } from "@/components/shared/FieldError";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { occasionUrl, shownUrl } from "@/lib/client-site";

interface CategoryLinkFieldProps {
  readonly value: string;
  readonly saved: string;
  readonly isActive: boolean;
  readonly error: string | null;
  readonly inputRef: Ref<HTMLInputElement>;
  readonly onChange: (event: ChangeEvent<HTMLInputElement>) => void;
  readonly onRestore: () => void;
}

/** Le lien de la page d'une occasion, distinct du nom de la catégorie. */
export function CategoryLinkField({
  value,
  saved,
  isActive,
  error,
  inputRef,
  onChange,
  onRestore,
}: CategoryLinkFieldProps) {
  const [copy, setCopy] = useState<"idle" | "done" | "failed">("idle");
  const changed = value !== saved;

  useEffect(() => {
    if (copy !== "done") return;
    const timeout = setTimeout(() => setCopy("idle"), 3500);
    return () => clearTimeout(timeout);
  }, [copy]);

  async function copyLink() {
    try {
      await navigator.clipboard.writeText(occasionUrl(saved));
      setCopy("done");
    } catch {
      setCopy("failed");
    }
  }

  const restore = changed && saved && (
    <button
      type="button"
      onClick={onRestore}
      className="min-h-11 text-sm font-semibold underline underline-offset-4"
    >
      Remettre l’ancien lien
    </button>
  );

  return (
    <div className="space-y-2 rounded-xl border bg-card p-3.5">
      <label htmlFor="category-slug" className="block text-sm font-semibold">
        Lien de la page
      </label>
      <p id="category-slug-help" className="text-sm text-muted-foreground">
        L’adresse que vous partagez. Minuscules, chiffres et tirets.
      </p>
      <Input
        ref={inputRef}
        id="category-slug"
        value={value}
        onChange={onChange}
        placeholder="ex : roses"
        autoCapitalize="none"
        autoCorrect="off"
        spellCheck={false}
        aria-invalid={Boolean(error)}
        aria-describedby={
          error ? "category-slug-error" : "category-slug-help"
        }
        className="min-h-11 border-herbier-field text-base"
      />
      {error ? (
        <>
          <FieldError id="category-slug-error">{error}</FieldError>
          <div className="text-primary">{restore}</div>
        </>
      ) : (
        <>
          <p className="text-sm break-all text-muted-foreground">
            {changed ? "Nouvelle adresse : " : "Aperçu : "}
            <span className="font-semibold text-primary">
              {shownUrl(value)}
            </span>
          </p>
          {changed && saved && (
            <div className="rounded-xl bg-[#ffdfa8] p-3 text-sm text-[#5c4300]">
              <p>L’ancien lien ne marchera plus après l’enregistrement.</p>
              {restore}
            </div>
          )}
        </>
      )}
      {saved && (
        <div className="space-y-2 border-t pt-2">
          <p className="text-sm break-all">
            <span className="text-muted-foreground">Lien actuel : </span>
            {shownUrl(saved)}
          </p>
          <div className="flex flex-wrap gap-2">
            <Button
              type="button"
              variant="neutral"
              className="min-h-11 rounded-full"
              onClick={copyLink}
            >
              {copy === "done" ? <Check aria-hidden /> : <Copy aria-hidden />}
              {copy === "done" ? "Lien copié" : "Copier"}
            </Button>
            {/* Une catégorie inactive n'a pas de page publique */}
            {isActive && (
              <Button asChild variant="neutral" className="min-h-11 rounded-full">
                <a href={occasionUrl(saved)} target="_blank" rel="noopener">
                  <ExternalLink aria-hidden /> Ouvrir
                </a>
              </Button>
            )}
          </div>
          <p role="status" className="sr-only">
            {copy === "done" ? "Lien copié" : ""}
          </p>
          <FieldError>
            {copy === "failed"
              ? "Copie impossible. Sélectionnez le lien."
              : null}
          </FieldError>
        </div>
      )}
    </div>
  );
}
