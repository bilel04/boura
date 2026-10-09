// Numéro tunisien : 8 chiffres après l'indicatif +216. L'admin tape les 8 chiffres ;
// un indicatif déjà présent (+216, 00216, 216) est accepté et n'est pas doublé.
const TUNISIAN_PHONE = /^(?:\+216|00216|216)?(\d{8})$/;

/**
 * `27 273 760`, `27273760` ou `+216 27 273 760` → `+216 27 273 760`.
 * `null` si ce n'est pas un numéro tunisien à 8 chiffres.
 */
export function normalizeTunisianPhone(value: string): string | null {
  const compact = value.replaceAll(/[\s.-]/g, '');
  const digits = TUNISIAN_PHONE.exec(compact)?.[1];
  if (!digits) return null;

  return `+216 ${digits.slice(0, 2)} ${digits.slice(2, 5)} ${digits.slice(5)}`;
}
