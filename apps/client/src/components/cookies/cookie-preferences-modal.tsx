"use client";

import { useEffect, useRef, useState } from "react";
import { X, ShieldCheck, BarChart2, Megaphone } from "lucide-react";
import Link from "next/link";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { useCookieConsent } from "@/stores/cookie-consent-store";

interface ToggleProps {
  enabled: boolean;
  disabled?: boolean;
  onChange: (value: boolean) => void;
  id: string;
}

function Toggle({ enabled, disabled = false, onChange, id }: ToggleProps) {
  return (
    <button
      id={id}
      type="button"
      role="switch"
      aria-checked={enabled}
      disabled={disabled}
      onClick={() => onChange(!enabled)}
      className={cn(
        "relative inline-flex h-6 w-11 shrink-0 items-center rounded-full outline-none transition-colors duration-200 focus-visible:ring-2 focus-visible:ring-brand focus-visible:ring-offset-2",
        enabled ? "bg-brand" : "bg-gray-300",
        disabled ? "cursor-not-allowed opacity-60" : "cursor-pointer",
      )}
    >
      <span
        className={cn(
          "inline-block size-4 rounded-full bg-white shadow transition-transform duration-200 motion-reduce:transition-none",
          enabled ? "translate-x-6" : "translate-x-1",
        )}
      />
    </button>
  );
}

const CATEGORIES = [
  {
    key: "necessary" as const,
    icon: ShieldCheck,
    label: "Nécessaires",
    description:
      "Indispensables au fonctionnement du site : panier, session de navigation. Ils ne peuvent pas être désactivés.",
    alwaysOn: true,
  },
  {
    key: "analytics" as const,
    icon: BarChart2,
    label: "Analytiques",
    description:
      "Nous aident à comprendre comment vous utilisez le site afin d'améliorer votre expérience (ex. Google Analytics). Aucune donnée vendue à des tiers.",
    alwaysOn: false,
  },
  {
    key: "marketing" as const,
    icon: Megaphone,
    label: "Marketing",
    description:
      "Permettent d'afficher des publicités pertinentes sur d'autres sites. Actuellement non utilisés.",
    alwaysOn: false,
  },
];

export function CookiePreferencesModal() {
  const { preferencesOpen, closePreferences } = useCookieConsent();

  // Close on Escape
  useEffect(() => {
    if (!preferencesOpen) return;
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && closePreferences();
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [preferencesOpen, closePreferences]);

  if (!preferencesOpen) return null;

  return <PreferencesPanel />;
}

// Mounted only while the modal is open, so the draft starts from the saved preferences
function PreferencesPanel() {
  const { preferences, closePreferences, savePreferences, acceptAll } =
    useCookieConsent();
  const panelRef = useRef<HTMLDivElement>(null);

  const [draft, setDraft] = useState({
    analytics: preferences.analytics,
    marketing: preferences.marketing,
  });

  // Keyboard users land in the dialog, and go back where they were when it closes
  useEffect(() => {
    const previous = document.activeElement as HTMLElement | null;
    panelRef.current?.focus();
    return () => previous?.focus?.();
  }, []);

  return (
    <div
      className="fixed inset-0 z-60 flex items-center justify-center p-4"
      aria-modal="true"
      role="dialog"
      aria-labelledby="cookie-preferences-title"
    >
      <div
        className="absolute inset-0 animate-fade-in bg-foreground/50 backdrop-blur-sm motion-reduce:animate-none"
        onClick={closePreferences}
      />

      <div
        ref={panelRef}
        tabIndex={-1}
        className="relative w-full max-w-lg animate-fade-in-scale overflow-hidden rounded-2xl bg-surface shadow-2xl outline-none motion-reduce:animate-none"
      >
        <div className="flex items-center justify-between bg-brand-gradient px-6 py-5">
          <h2
            id="cookie-preferences-title"
            className="font-heading text-xl font-semibold text-white"
          >
            Préférences cookies
          </h2>
          <button
            type="button"
            onClick={closePreferences}
            className="cursor-pointer rounded-full p-1.5 text-white/80 outline-none transition-colors hover:bg-white/10 hover:text-white focus-visible:ring-2 focus-visible:ring-white"
            aria-label="Fermer"
          >
            <X className="size-5" />
          </button>
        </div>

        <div className="max-h-[60vh] space-y-4 overflow-y-auto px-6 py-5">
          <p className="text-sm text-muted-foreground">
            Choisissez les cookies que vous autorisez. Consultez notre{" "}
            <Link
              href="/politique-de-confidentialite"
              className="font-medium text-brand-dark underline-offset-2 hover:underline"
              onClick={closePreferences}
            >
              politique de confidentialité
            </Link>{" "}
            pour plus de détails.
          </p>

          {CATEGORIES.map(({ key, icon: Icon, label, description, alwaysOn }) => {
            const enabled = key === "necessary" ? true : draft[key];

            return (
              <div
                key={key}
                className="flex items-start gap-4 rounded-xl bg-soft p-4"
              >
                <span className="mt-0.5 flex size-9 shrink-0 items-center justify-center rounded-full bg-surface text-brand-dark">
                  <Icon aria-hidden className="size-4" />
                </span>
                <div className="min-w-0 flex-1">
                  <div className="mb-1 flex items-center justify-between gap-3">
                    <label
                      htmlFor={`toggle-${key}`}
                      className="cursor-pointer text-sm font-semibold text-foreground"
                    >
                      {label}
                    </label>
                    <Toggle
                      id={`toggle-${key}`}
                      enabled={enabled}
                      disabled={alwaysOn}
                      onChange={(val) =>
                        !alwaysOn &&
                        setDraft((prev) => ({ ...prev, [key]: val }))
                      }
                    />
                  </div>
                  <p className="text-xs leading-relaxed text-muted-foreground">
                    {description}
                  </p>
                  {alwaysOn && (
                    <span className="mt-1.5 inline-block rounded-full bg-brand/10 px-2 py-0.5 text-xs font-medium text-brand-dark">
                      Toujours actif
                    </span>
                  )}
                </div>
              </div>
            );
          })}
        </div>

        <div className="flex flex-col gap-2 border-t border-border px-6 py-4 sm:flex-row">
          <Button
            variant="secondary"
            size="sm"
            className="flex-1"
            onClick={() => savePreferences(draft)}
          >
            Enregistrer mes choix
          </Button>
          <Button size="sm" className="flex-1" onClick={acceptAll}>
            Tout accepter
          </Button>
        </div>
      </div>
    </div>
  );
}
