export const SITE = {
  email: "contact@boura.tn",
  phone: "+216 27 273 760",
  phoneHref: "tel:+21627273760",
  whatsappNumber: "21627273760",
  instagram: "https://www.instagram.com/boura_by_cha",
  facebook: "https://www.facebook.com/EntretienJardinVentePlanteDecor",
} as const;

export function whatsappHref(message: string) {
  return `https://wa.me/${SITE.whatsappNumber}?text=${encodeURIComponent(message)}`;
}

export function contactHref(bouquetName?: string) {
  return bouquetName
    ? `/contact?bouquet=${encodeURIComponent(bouquetName)}`
    : "/contact";
}
