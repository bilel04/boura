"use client";

import { useEffect, useSyncExternalStore } from "react";
import { useCookieConsent } from "@/stores/cookie-consent-store";
import { CookieBanner } from "./cookie-banner";
import { CookiePreferencesModal } from "./cookie-preferences-modal";

const subscribeNoop = () => () => {};

export function CookieConsentManager() {
  const { hasConsented, preferences } = useCookieConsent();
  // Prevent hydration mismatch: render nothing until client is mounted
  const mounted = useSyncExternalStore(
    subscribeNoop,
    () => true,
    () => false,
  );

  // Load Google Analytics when analytics consent is given
  useEffect(() => {
    if (!mounted || !hasConsented || !preferences.analytics) return;
    if (document.getElementById("ga-script")) return;

    const GA_ID = process.env.NEXT_PUBLIC_GA_ID;
    if (!GA_ID) return;

    const script = document.createElement("script");
    script.id = "ga-script";
    script.src = `https://www.googletagmanager.com/gtag/js?id=${GA_ID}`;
    script.async = true;
    document.head.appendChild(script);

    const inline = document.createElement("script");
    inline.id = "ga-inline";
    inline.text = `
      window.dataLayer = window.dataLayer || [];
      function gtag(){dataLayer.push(arguments);}
      gtag('js', new Date());
      gtag('config', '${GA_ID}');
    `;
    document.head.appendChild(inline);
  }, [mounted, hasConsented, preferences.analytics]);

  if (!mounted) return null;

  return (
    <>
      {!hasConsented && <CookieBanner />}
      <CookiePreferencesModal />
    </>
  );
}
