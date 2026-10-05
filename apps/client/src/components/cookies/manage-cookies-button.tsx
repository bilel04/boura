"use client";

import { Settings2 } from "lucide-react";
import { useCookieConsent } from "@/stores/cookie-consent-store";

export function ManageCookiesButton() {
  const { openPreferences } = useCookieConsent();

  return (
    <li>
      <button
        onClick={openPreferences}
        className="flex items-center gap-1.5 text-white/85 hover:text-white text-sm transition-colors cursor-pointer"
      >
        <Settings2 className="w-3.5 h-3.5" />
        Gérer mes cookies
      </button>
    </li>
  );
}
