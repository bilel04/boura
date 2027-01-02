"use client";

import { CircleCheck } from "lucide-react";
import { useEffect, useSyncExternalStore } from "react";
import { disableAnalytics, enableAnalytics } from "@/lib/analytics";
import { useCookieConsent } from "@/stores/cookie-consent-store";
import { CookieBanner } from "./cookie-banner";
import { CookiePreferencesModal } from "./cookie-preferences-modal";

const subscribeNoop = () => () => {};

export function CookieConsentManager() {
  const { hasConsented, preferences, notice, clearNotice } = useCookieConsent();
  // Prevent hydration mismatch: render nothing until client is mounted
  const mounted = useSyncExternalStore(
    subscribeNoop,
    () => true,
    () => false,
  );

  // Un choix fait dans un autre onglet vaut ici aussi, et n'est pas réécrit par l'ancien
  useEffect(() => {
    const sync = (event: StorageEvent) => {
      if (event.key === useCookieConsent.persist.getOptions().name) void useCookieConsent.persist.rehydrate();
    };
    window.addEventListener("storage", sync);
    return () => window.removeEventListener("storage", sync);
  }, []);

  // Le choix enregistré s'applique dès l'arrivée, refus compris
  useEffect(() => {
    if (!mounted || !hasConsented) return;
    if (preferences.analytics) enableAnalytics();
    else disableAnalytics();
  }, [mounted, hasConsented, preferences.analytics]);

  useEffect(() => {
    if (!notice) return;
    const timer = setTimeout(clearNotice, 3500);
    return () => clearTimeout(timer);
  }, [notice, clearNotice]);

  if (!mounted) return null;

  return (
    <>
      {!hasConsented && <CookieBanner />}
      <CookiePreferencesModal />
      {/* La zone existe avant le message, sinon il n'est pas lu */}
      <div aria-live="polite" className="pointer-events-none fixed inset-x-0 bottom-24 z-60 flex justify-center px-4">
        {notice && (
          <p className="flex items-center gap-2 rounded-full bg-foreground px-4 py-2.5 text-sm font-medium text-white shadow-lg">
            <CircleCheck aria-hidden className="size-4 shrink-0" />
            {notice === "stopped" ? "Mesure d'audience arrêtée" : "Choix enregistré"}
          </p>
        )}
      </div>
    </>
  );
}
