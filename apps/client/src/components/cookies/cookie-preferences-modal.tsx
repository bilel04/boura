"use client";

import { useEffect, useState } from "react";
import { X, ShieldCheck, BarChart2, Megaphone } from "lucide-react";
import Link from "next/link";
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
      role="switch"
      aria-checked={enabled}
      disabled={disabled}
      onClick={() => !disabled && onChange(!enabled)}
      className={[
        "relative inline-flex h-6 w-11 shrink-0 items-center rounded-full transition-colors duration-200",
        enabled ? "bg-[#277475]" : "bg-gray-300",
        disabled ? "opacity-60 cursor-not-allowed" : "cursor-pointer",
      ].join(" ")}
    >
      <span
        className={[
          "inline-block h-4 w-4 transform rounded-full bg-white shadow transition-transform duration-200",
          enabled ? "translate-x-6" : "translate-x-1",
        ].join(" ")}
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
  const { preferences, preferencesOpen, closePreferences, savePreferences, acceptAll } =
    useCookieConsent();

  const [draft, setDraft] = useState({
    analytics: preferences.analytics,
    marketing: preferences.marketing,
  });

  // Sync draft when modal opens
  useEffect(() => {
    if (preferencesOpen) {
      setDraft({ analytics: preferences.analytics, marketing: preferences.marketing });
    }
  }, [preferencesOpen, preferences.analytics, preferences.marketing]);

  // Close on Escape
  useEffect(() => {
    if (!preferencesOpen) return;
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && closePreferences();
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [preferencesOpen, closePreferences]);

  if (!preferencesOpen) return null;

  return (
    <div
      className="fixed inset-0 z-[60] flex items-center justify-center p-4"
      aria-modal="true"
      role="dialog"
      aria-label="Préférences cookies"
    >
      {/* Overlay */}
      <div
        className="absolute inset-0 bg-black/50 backdrop-blur-sm"
        onClick={closePreferences}
      />

      {/* Panel */}
      <div className="relative w-full max-w-lg bg-white rounded-2xl shadow-2xl overflow-hidden">
        {/* Header */}
        <div
          className="px-6 py-5 flex items-center justify-between"
          style={{ background: "linear-gradient(135deg, #277475, #1d4f2f)" }}
        >
          <h2
            className="text-lg font-bold text-white"
            style={{ fontFamily: "Playfair Display, serif" }}
          >
            Préférences cookies
          </h2>
          <button
            onClick={closePreferences}
            className="p-1.5 rounded-lg text-white/80 hover:text-white hover:bg-white/10 transition-colors cursor-pointer"
            aria-label="Fermer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Body */}
        <div className="px-6 py-5 space-y-4 max-h-[60vh] overflow-y-auto">
          <p className="text-sm text-gray-600">
            Choisissez les cookies que vous autorisez. Consultez notre{" "}
            <Link
              href="/politique-de-confidentialite"
              className="text-[#277475] hover:underline font-medium"
              onClick={closePreferences}
            >
              politique de confidentialité
            </Link>{" "}
            pour plus de détails.
          </p>

          {CATEGORIES.map(({ key, icon: Icon, label, description, alwaysOn }) => {
            const enabled =
              key === "necessary" ? true : draft[key as "analytics" | "marketing"];

            return (
              <div
                key={key}
                className="flex items-start gap-4 p-4 rounded-xl border border-gray-100 bg-gray-50"
              >
                <div className="shrink-0 p-2 rounded-lg bg-white shadow-sm border border-gray-200 mt-0.5">
                  <Icon className="w-4 h-4 text-[#277475]" />
                </div>
                <div className="flex-1 min-w-0">
                  <div className="flex items-center justify-between gap-3 mb-1">
                    <label
                      htmlFor={`toggle-${key}`}
                      className="text-sm font-semibold text-gray-900 cursor-pointer"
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
                  <p className="text-xs text-gray-500 leading-relaxed">
                    {description}
                  </p>
                  {alwaysOn && (
                    <span className="inline-block mt-1.5 text-xs font-medium text-[#277475] bg-[#277475]/10 px-2 py-0.5 rounded-full">
                      Toujours actif
                    </span>
                  )}
                </div>
              </div>
            );
          })}
        </div>

        {/* Footer */}
        <div className="px-6 py-4 border-t border-gray-100 flex flex-col sm:flex-row gap-2">
          <button
            onClick={() => savePreferences(draft)}
            className="flex-1 px-4 py-2.5 rounded-lg border border-[#277475] text-[#277475] text-sm font-semibold hover:bg-[#277475]/5 transition-colors cursor-pointer"
          >
            Enregistrer mes choix
          </button>
          <button
            onClick={acceptAll}
            className="flex-1 px-4 py-2.5 rounded-lg bg-gradient-to-r from-[#277475] to-[#1d4f2f] text-white text-sm font-semibold hover:shadow-md transition-all cursor-pointer"
          >
            Tout accepter
          </button>
        </div>
      </div>
    </div>
  );
}
