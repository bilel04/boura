"use client";

import Link from "next/link";
import { Cookie } from "lucide-react";
import { useCookieConsent } from "@/stores/cookie-consent-store";

export function CookieBanner() {
  const { acceptAll, rejectAll, openPreferences } = useCookieConsent();

  return (
    <div
      role="dialog"
      aria-label="Gestion des cookies"
      className="fixed bottom-0 left-0 right-0 z-50 p-4 md:p-6 animate-slide-up"
    >
      <div className="mx-auto max-w-5xl bg-white rounded-2xl shadow-2xl border border-gray-100 p-6 md:flex md:items-center md:gap-8">
        {/* Icône + texte */}
        <div className="flex items-start gap-4 flex-1 mb-5 md:mb-0">
          <div className="shrink-0 p-2.5 rounded-xl bg-gradient-to-br from-[#277475] to-[#1d4f2f]">
            <Cookie className="w-5 h-5 text-white" />
          </div>
          <div>
            <p className="font-semibold text-gray-900 mb-1">
              Nous utilisons des cookies
            </p>
            <p className="text-sm text-gray-600 leading-relaxed">
              Certains cookies sont nécessaires au fonctionnement du site. D&rsquo;autres nous aident à améliorer votre expérience.{" "}
              <Link
                href="/politique-de-confidentialite"
                className="text-[#277475] hover:underline font-medium"
              >
                En savoir plus
              </Link>
            </p>
          </div>
        </div>

        {/* Actions */}
        <div className="flex flex-col sm:flex-row gap-2 shrink-0">
          <button
            onClick={rejectAll}
            className="px-5 py-2.5 rounded-lg border border-gray-300 text-gray-700 text-sm font-medium hover:bg-gray-50 transition-colors cursor-pointer"
          >
            Tout refuser
          </button>
          <button
            onClick={openPreferences}
            className="px-5 py-2.5 rounded-lg border border-[#277475] text-[#277475] text-sm font-medium hover:bg-[#277475]/5 transition-colors cursor-pointer"
          >
            Personnaliser
          </button>
          <button
            onClick={acceptAll}
            className="px-5 py-2.5 rounded-lg bg-gradient-to-r from-[#277475] to-[#1d4f2f] text-white text-sm font-semibold hover:shadow-md transition-all hover:-translate-y-0.5 cursor-pointer"
          >
            Tout accepter
          </button>
        </div>
      </div>
    </div>
  );
}
