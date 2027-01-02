"use client";

import { useRef, useState } from "react";
import { X, ShieldCheck, BarChart2, Megaphone } from "lucide-react";
import Link from "next/link";
import { Dialog } from "radix-ui";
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
        "group flex h-11 w-12 shrink-0 items-center justify-end outline-none",
        disabled ? "cursor-not-allowed opacity-60" : "cursor-pointer",
      )}
    >
      <span
        className={cn(
          "relative inline-flex h-6 w-11 items-center rounded-full border-2 transition-colors duration-200 group-focus-visible:ring-2 group-focus-visible:ring-brand group-focus-visible:ring-offset-2 motion-reduce:transition-none",
          enabled ? "border-brand bg-brand" : "border-field bg-surface",
        )}
      >
        <span
          className={cn(
            "inline-block size-4 rounded-full shadow transition-transform duration-200 motion-reduce:transition-none",
            enabled ? "translate-x-5.5 bg-white" : "translate-x-0.5 bg-subtle",
          )}
        />
      </span>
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
  const { preferences, preferencesOpen, closePreferences } = useCookieConsent();
  // Là où le clavier se trouvait, pour l'y remettre à la fermeture
  const previous = useRef<HTMLElement>(null);

  return (
    <Dialog.Root open={preferencesOpen} onOpenChange={(open) => !open && closePreferences()}>
      <Dialog.Portal>
        <Dialog.Overlay className="fixed inset-0 z-60 animate-fade-in bg-foreground/50 backdrop-blur-sm motion-reduce:animate-none" />
        {/* Fenêtre basse (zoom à 200 %) : tout défile, titre et boutons compris */}
        <Dialog.Content
          aria-describedby={undefined}
          onOpenAutoFocus={() => {
            previous.current = document.activeElement as HTMLElement | null;
          }}
          onCloseAutoFocus={(event) => {
            event.preventDefault();
            previous.current?.focus();
          }}
          className="fixed inset-0 z-60 m-auto flex h-fit max-h-[calc(100dvh-2rem)] w-[calc(100%-2rem)] max-w-lg animate-fade-in-scale flex-col overflow-hidden rounded-2xl bg-surface shadow-2xl outline-none motion-reduce:animate-none [@media(max-height:559px)]:overflow-y-auto"
        >
          {/* Un choix venu d'un autre onglet repart d'un brouillon à jour */}
          <PreferencesPanel key={`${preferences.analytics}-${preferences.marketing}`} />
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}

// Mounted only while the modal is open, so the draft starts from the saved preferences
function PreferencesPanel() {
  const { preferences, closePreferences, savePreferences, acceptAll, rejectAll } =
    useCookieConsent();

  const [draft, setDraft] = useState({
    analytics: preferences.analytics,
    marketing: preferences.marketing,
  });

  return (
    <>
        <div className="flex shrink-0 items-center justify-between bg-brand-gradient px-6 py-4">
          <Dialog.Title className="font-heading text-xl font-semibold text-white">
            Préférences cookies
          </Dialog.Title>
          <Dialog.Close
            className="flex size-11 cursor-pointer items-center justify-center rounded-full text-white outline-none transition-colors hover:bg-white/10 focus-visible:ring-2 focus-visible:ring-white"
            aria-label="Fermer"
          >
            <X aria-hidden className="size-5" />
          </Dialog.Close>
        </div>

        <div className="min-h-0 flex-1 space-y-4 overflow-y-auto px-6 py-5 [@media(max-height:559px)]:flex-none [@media(max-height:559px)]:overflow-visible">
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
                  <div className="flex items-center justify-between gap-3">
                    <label
                      htmlFor={`toggle-${key}`}
                      className="flex min-h-11 flex-1 cursor-pointer items-center text-sm font-semibold text-foreground"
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

        <div className="flex shrink-0 flex-col gap-2 border-t border-border px-6 py-4">
          <div className="grid grid-cols-2 gap-2">
            <Button variant="secondary" size="sm" className="min-h-11" onClick={rejectAll}>
              Tout refuser
            </Button>
            <Button variant="secondary" size="sm" className="min-h-11" onClick={acceptAll}>
              Tout accepter
            </Button>
          </div>
          <Button size="sm" className="min-h-11" onClick={() => savePreferences(draft)}>
            Enregistrer mes choix
          </Button>
        </div>
    </>
  );
}
