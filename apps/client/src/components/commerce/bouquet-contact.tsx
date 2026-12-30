"use client";

import { availabilityOf, bouquetMessage, type Availability } from "@/lib/whatsapp-message";
import { contactHref } from "@/lib/site";
import { Mail, Truck } from "lucide-react";
import Link from "next/link";
import { AvailabilityNote } from "./availability";
import { ContactActions } from "./contact-actions";

export const BOUQUET_ACTIONS_ID = "bouquet-actions";

export const primaryLabelFor = (availability: Availability) =>
  availability === "out_of_stock"
    ? "Demander une alternative"
    : availability === "no_price"
      ? "Demander le prix"
      : "Demander sur WhatsApp";

const LINK =
  "inline-flex min-h-11 items-center gap-2.5 font-medium text-brand-dark underline underline-offset-4";

/** En vitrine : la disponibilité et les moyens de joindre la boutique, sur la fiche. */
export function BouquetContact({
  bouquet,
}: {
  bouquet: { name: string; slug: string; price: number; status?: string; deliverableToday?: boolean };
}) {
  const availability = availabilityOf(bouquet);
  return (
    <div className="flex flex-col gap-4">
      <AvailabilityNote availability={availability} />
      <ContactActions
        buttonsId={BOUQUET_ACTIONS_ID}
        message={bouquetMessage(bouquet, availability)}
        primaryLabel={primaryLabelFor(availability)}
        number
      />
      <p className="text-sm text-muted-foreground">
        WhatsApp s&rsquo;ouvre avec un message prêt. Ajoutez-y la date souhaitée, rien ne part sans vous.
      </p>
      <div className="flex flex-col items-start">
        <Link href={contactHref(bouquet.slug)} className={LINK}>
          <Mail aria-hidden className="size-5 shrink-0" />
          Écrire un message à propos de ce bouquet
        </Link>
        <Link href="/livraison" className={LINK}>
          <Truck aria-hidden className="size-5 shrink-0" />
          Vérifier la livraison
        </Link>
      </div>
    </div>
  );
}
