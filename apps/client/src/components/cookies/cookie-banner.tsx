"use client";

import Link from "next/link";
import { Cookie } from "lucide-react";
import { Button } from "@/components/ui/button";
import { useCookieConsent } from "@/stores/cookie-consent-store";

export function CookieBanner() {
  const { acceptAll, rejectAll, openPreferences } = useCookieConsent();

  return (
    <div
      role="dialog"
      aria-label="Gestion des cookies"
      className="fixed inset-x-0 bottom-0 z-50 p-4 animate-slide-up motion-reduce:animate-none md:p-6"
    >
      <div className="mx-auto max-w-5xl rounded-2xl border border-border bg-surface p-6 shadow-2xl md:flex md:items-center md:gap-8">
        <div className="mb-5 flex flex-1 items-start gap-4 md:mb-0">
          <span className="flex size-11 shrink-0 items-center justify-center rounded-full bg-soft text-brand-dark">
            <Cookie aria-hidden className="size-5" />
          </span>
          <div>
            <p className="mb-1 font-heading text-lg font-semibold text-brand-dark">
              Nous utilisons des cookies
            </p>
            <p className="text-sm leading-relaxed text-muted-foreground">
              Certains cookies sont nécessaires au fonctionnement du site. D&rsquo;autres nous aident à améliorer votre expérience.{" "}
              <Link
                href="/politique-de-confidentialite"
                className="font-medium text-brand-dark underline-offset-2 hover:underline"
              >
                En savoir plus
              </Link>
            </p>
          </div>
        </div>

        <div className="flex shrink-0 flex-col gap-2 sm:flex-row">
          <Button variant="secondary" size="sm" onClick={rejectAll}>
            Tout refuser
          </Button>
          <Button variant="ghost" size="sm" onClick={openPreferences}>
            Personnaliser
          </Button>
          <Button size="sm" onClick={acceptAll}>
            Tout accepter
          </Button>
        </div>
      </div>
    </div>
  );
}
