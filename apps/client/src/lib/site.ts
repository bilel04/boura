import type { Schemas } from "@boura/api-types";
/**
 * Coordonnées par défaut de la boutique. Les valeurs en vigueur viennent de
 * l'API (`useShopInfo`), modifiables depuis l'admin ; ces valeurs servent
 * de départ avant la réponse et de repli si l'API est indisponible.
 */
export const SITE = {
  email: "contact@boura.tn",
  phone: "+216 27 273 760",
  address: "Midoun Center, Midoun\nDjerba, Tunisie",
  hours: "Lundi - Samedi : 9h - 18h\nDimanche : 10h - 18h",
  instagram: "https://www.instagram.com/boura_by_cha",
  facebook: "https://www.facebook.com/EntretienJardinVentePlanteDecor",
} as const;

type ShopInfoDto = Schemas["ShopInfoDto"];

/** Coordonnées réglées dans l'admin ; les valeurs de repli n'ont ni seconde boutique ni date d'ouverture. */
type Optional = "houmtSoukActive" | "houmtSoukAddress" | "houmtSoukPhone" | "houmtSoukHours" | "houmtSoukOpeningDate" | "houmtSoukOpeningStart" | "houmtSoukOpeningEnd";
export type ShopInfo = Omit<ShopInfoDto, Optional> & Partial<Pick<ShopInfoDto, Optional>>;

/** `+216 27 273 760` → `tel:+21627273760`. */
export function phoneHref(phone: string = SITE.phone) {
  return `tel:+${phoneDigits(phone)}`;
}

function phoneDigits(phone: string) {
  return phone.replace(/\D/g, "");
}

export function whatsappHref(message: string, phone: string = SITE.phone) {
  return `https://wa.me/${phoneDigits(phone)}?text=${encodeURIComponent(message)}`;
}

/** La page contact, avec le bouquet choisi (son slug). */
export function contactHref(bouquetSlug?: string) {
  return bouquetSlug
    ? `/contact?bouquet=${encodeURIComponent(bouquetSlug)}`
    : "/contact";
}
