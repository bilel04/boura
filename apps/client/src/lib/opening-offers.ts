/** Offres d'ouverture : voir docs/spec-ouverture-houmt-souk.md § 5. */
export interface OpeningOffer {
  id: "rose" | "marina" | "attention";
  /** `{jour}` est remplacé par le jour d'ouverture réglé dans l'admin. */
  title: string;
  /** Passer à `true` seulement quand Boura a confirmé l'offre et ses conditions. */
  confirmed: boolean;
}

export const OPENING_OFFERS: OpeningOffer[] = [
  { id: "rose", title: "Une rose offerte à chaque visiteur le {jour}", confirmed: false },
  { id: "marina", title: "Le bouquet Marina, édition limitée d’ouverture", confirmed: false },
  { id: "attention", title: "Montrez cette page en boutique : une petite attention vous attend", confirmed: false },
];

/** En production, les offres confirmées seulement ; en développement, toutes. */
export function visibleOffers(production = process.env.NODE_ENV === "production") {
  return OPENING_OFFERS.filter((offer) => offer.confirmed || !production);
}

/** `date` est celle d'`opening()`, « dimanche 10 janvier » : le titre ne garde que « 10 janvier ». */
export function offerTitle(offer: OpeningOffer, date: string) {
  return offer.title.replace("{jour}", date.slice(date.indexOf(" ") + 1));
}
