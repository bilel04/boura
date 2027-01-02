/**
 * Les liens tels que le site les construit, à partir de la saisie en cours.
 * Le numéro est mis au format de l'API (`+216 27 273 760`) avant de former le lien.
 */
export function normalizeTunisianPhone(value: string): string | null {
  const digits = /^(?:\+216|00216|216)?(\d{8})$/.exec(value.replace(/[\s.-]/g, ""))?.[1];
  return digits ? `+216 ${digits.slice(0, 2)} ${digits.slice(2, 5)} ${digits.slice(5)}` : null;
}

const digitsOf = (phone: string) => phone.replace(/\D/g, "");

export const phoneHref = (phone: string) => `tel:+${digitsOf(phone)}`;

export const whatsappHref = (message: string, phone: string) =>
  `https://wa.me/${digitsOf(phone)}?text=${encodeURIComponent(message)}`;

/** Les messages que le site prépare pour chaque boutique. */
export const SHOP_MESSAGES = {
  MIDOUN: "Bonjour Boura, je souhaite commander un bouquet.",
  HOUMT_SOUK: "Bonjour Boura Houmt Souk,",
} as const;
