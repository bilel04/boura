"use client";

import { CircleCheck, Cookie } from "lucide-react";
import { useSyncExternalStore } from "react";
import { Button } from "@/components/ui/button";
import { useCookieConsent } from "@/stores/cookie-consent-store";

const subscribeNoop = () => () => {};

/** Ce que le visiteur a choisi, et le moyen d'en changer. */
export function CookieChoices() {
  const { hasConsented, preferences, withdrawn, openPreferences } = useCookieConsent();
  // Le choix n'est connu que dans le navigateur
  const mounted = useSyncExternalStore(subscribeNoop, () => true, () => false);
  if (!mounted) return null;

  return (
    <div className="mt-5 rounded-xl bg-soft p-4">
      <h3 className="mb-2 font-semibold text-brand-dark">Vos choix sur cet appareil</h3>
      {hasConsented ? (
        <ul className="space-y-1">
          <li>
            Nécessaires : <strong className="font-semibold">toujours actifs</strong>
          </li>
          <li>
            Mesure d’audience :{" "}
            <strong className="font-semibold">{preferences.analytics ? "acceptée" : "refusée"}</strong>
          </li>
          <li>
            Marketing : <strong className="font-semibold">{preferences.marketing ? "accepté" : "refusé"}</strong>
          </li>
        </ul>
      ) : (
        <p>Vous n’avez pas encore choisi. Seuls les cookies nécessaires sont actifs.</p>
      )}
      {withdrawn && (
        <p className="mt-2 flex items-start gap-2 text-sm">
          <CircleCheck aria-hidden className="mt-0.5 size-4 shrink-0 text-brand-dark" />
          Votre accord est retiré. La mesure d’audience est arrêtée.
        </p>
      )}
      <Button variant="secondary" size="sm" className="mt-3 min-h-11 bg-surface" onClick={openPreferences}>
        <Cookie aria-hidden />
        Gérer mes cookies
      </Button>
    </div>
  );
}
