"use client";

import { useCookieConsent } from "@/stores/cookie-consent-store";
import { cn } from "@/lib/utils";

export function ManageCookiesButton({ className }: { className?: string }) {
  const { openPreferences } = useCookieConsent();

  return (
    <button onClick={openPreferences} className={cn("cursor-pointer", className)}>
      Gérer mes cookies
    </button>
  );
}
