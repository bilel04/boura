"use client";

import { ContactBlock } from "@/components/commerce/contact-block";
import { SimilarOccasions } from "@/components/commerce/similar-occasions";
import { Button } from "@/components/ui/button";
import { useShopInfo } from "@/hooks/use-shop-info";
import { phoneHref } from "@/lib/site";
import { retiredBouquetMessage } from "@/lib/whatsapp-message";
import { Flower2, Phone, RefreshCw } from "lucide-react";
import Link from "next/link";

/** En vitrine : fiche introuvable ou en panne, avec toujours un moyen de joindre la boutique. */
export function BouquetUnavailable({ onRetry }: { onRetry?: () => void }) {
  return onRetry ? <Unreachable onRetry={onRetry} /> : <Retired />;
}

// La liste ne reçoit rien du bouquet retiré : ni nom, ni photo, ni occasion
function Retired() {
  return (
    <div className="flex flex-col items-center gap-4 py-10 text-center">
      <span className="flex size-16 items-center justify-center rounded-full bg-soft text-rose">
        <Flower2 aria-hidden className="size-8" />
      </span>
      <div role="alert">
        <h1 className="font-heading text-4xl font-semibold text-balance text-brand-dark md:text-5xl">
          Ce bouquet n&apos;est plus proposé
        </h1>
        <p className="mt-3 text-muted-foreground">Il a peut-être été retiré de la collection.</p>
      </div>
      <SimilarOccasions />
      <Button asChild className="w-full max-w-sm sm:w-auto">
        <Link href="/bouquets">Voir les bouquets</Link>
      </Button>
      <div className="mt-4 w-full">
        <ContactBlock text="La boutique peut aussi vous conseiller." message={retiredBouquetMessage} />
      </div>
    </div>
  );
}

function Unreachable({ onRetry }: { onRetry: () => void }) {
  const shop = useShopInfo();
  return (
    <div role="alert" className="flex flex-col items-center gap-3 rounded-[18px] bg-soft px-5 py-14 text-center">
      <h1 className="font-heading text-2xl font-semibold text-brand-dark">Le bouquet ne s&apos;affiche pas</h1>
      <p className="max-w-md text-muted-foreground">Vérifiez votre connexion, puis réessayez.</p>
      <div className="mt-2 flex flex-col gap-3 sm:flex-row">
        <Button onClick={onRetry}>
          <RefreshCw aria-hidden />
          Réessayer
        </Button>
        <Button asChild variant="secondary">
          <a href={phoneHref(shop.phone)}>
            <Phone aria-hidden />
            Appeler le {shop.phone}
          </a>
        </Button>
      </div>
    </div>
  );
}
