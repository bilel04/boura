import { Mail, Truck } from "lucide-react";
import type { ElementType } from "react";
import { primaryLabelFor, type Availability } from "./availability";
import { AvailabilityNote } from "./availability-note";
import { ContactActionsView } from "./contact-actions";

export const BOUQUET_ACTIONS_ID = "bouquet-actions";

const LINK =
  "inline-flex min-h-11 items-center gap-2.5 font-medium text-brand-dark underline underline-offset-4";

/** En vitrine : la disponibilité et les moyens de joindre la boutique, sur la fiche. */
export function BouquetContactView({
  availability,
  phone,
  whatsappHref,
  phoneHref,
  contactHref,
  link: Link = "a",
  anchor,
}: {
  availability: Availability;
  phone: string;
  whatsappHref: string;
  phoneHref: string;
  contactHref: string;
  /** Les liens vers une autre page du site. */
  link?: ElementType;
  anchor?: ElementType;
}) {
  return (
    <div className="flex flex-col gap-4">
      <AvailabilityNote availability={availability} />
      <ContactActionsView
        buttonsId={BOUQUET_ACTIONS_ID}
        phone={phone}
        whatsappHref={whatsappHref}
        phoneHref={phoneHref}
        primaryLabel={primaryLabelFor(availability)}
        number
        anchor={anchor}
      />
      <p className="text-sm text-muted-foreground">
        WhatsApp s&rsquo;ouvre avec un message prêt. Ajoutez-y la date souhaitée, rien ne part sans vous.
      </p>
      <div className="flex flex-col items-start">
        <Link href={contactHref} className={LINK}>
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
