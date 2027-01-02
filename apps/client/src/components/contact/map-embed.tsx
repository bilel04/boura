"use client";

import { ExternalLink, MapPin } from "lucide-react";
import Link from "next/link";
import { useState } from "react";
import { Button } from "@/components/ui/button";

const MAP_SRC =
  "https://www.google.com/maps/embed?pb=!1m18!1m12!1m3!1d3315.1623464899567!2d10.991474999999998!3d33.8081233!2m3!1f0!2f0!3f0!3m2!1i1024!2i768!4f13.1!3m3!1m2!1s0x13aa978c03cc8fc5%3A0x9f949008e9be54d7!2sBoura%20by%20cha!5e0!3m2!1sfr!2stn!4v1775510412170!5m2!1sfr!2stn";

/** Lien Google Maps construit sur l'adresse en vigueur (modifiable depuis l'admin). */
function mapsSearchHref(address: string) {
  const query = `Boura by Cha, ${address.replace(/\s*\n\s*/g, ", ")}`;
  return `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(query)}`;
}

/**
 * La carte vient de Google : elle ne se charge qu'après un clic, car Google
 * reçoit alors l'adresse IP du visiteur et peut déposer ses propres cookies.
 */
export function MapEmbed({
  address,
  place,
}: {
  address: string;
  /** Une autre boutique que celle de Midoun. */
  place?: { title: string; src: string; href: string };
}) {
  const [shown, setShown] = useState(false);

  if (shown) {
    return (
      <iframe
        title={place?.title ?? "Boura by Cha sur Google Maps"}
        src={place?.src ?? MAP_SRC}
        width="600"
        height="450"
        style={{ border: 0 }}
        allowFullScreen
        referrerPolicy="no-referrer-when-downgrade"
        className="h-80 w-full md:h-112"
      />
    );
  }

  return (
    <div className="flex h-80 flex-col items-center justify-center gap-5 bg-soft px-6 text-center md:h-112">
      <MapPin aria-hidden className="size-9 text-brand-dark" />
      <p className="max-w-lg text-sm text-muted-foreground">
        Afficher la carte charge un contenu fourni par Google, qui peut recevoir votre adresse IP
        et déposer des cookies. Elle ne s&rsquo;affiche qu&rsquo;avec votre accord.{" "}
        <Link href="/politique-de-confidentialite#cookies" className="underline">
          En savoir plus
        </Link>
      </p>
      <div className="flex flex-wrap items-center justify-center gap-3">
        <Button type="button" onClick={() => setShown(true)}>
          Afficher la carte
        </Button>
        <Button asChild variant="secondary">
          <a href={place?.href ?? mapsSearchHref(address)} target="_blank" rel="noopener noreferrer">
            <ExternalLink />
            Ouvrir dans Google Maps
          </a>
        </Button>
      </div>
    </div>
  );
}
