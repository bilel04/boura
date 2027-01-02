/** La saisie d'un montant en dinars, la même pour les zones et la caisse. */
const AMOUNT = /^\d+([.,]\d+)?$/;

export const amountOf = (raw: string) => Number(raw.trim().replace(",", "."));
export const twoDecimals = (amount: number) => amount.toFixed(2).replace(".", ",");

/**
 * L'API garde deux décimales. Au-delà, sur le texte saisi et non sur le nombre,
 * on propose les deux montants voisins : rien n'est arrondi à la place de la personne.
 */
export function neighbours(raw: string) {
  const [, kept] = /^(\d+[.,]\d{2})\d*[1-9]\d*$/.exec(raw.trim()) ?? [];
  if (!kept) return undefined;
  const cents = Math.round(amountOf(kept) * 100);
  return [twoDecimals(cents / 100), twoDecimals((cents + 1) / 100)] as const;
}

/** Le refus d'une troisième décimale ; rien pour le reste. */
export function tooPrecise(raw: string): string | undefined {
  const choices = neighbours(raw);
  return choices
    && `${raw.trim()} n'est pas possible : deux décimales au plus. Choisissez ${choices[0]} ou ${choices[1]}.`;
}

export const isAmount = (raw: string) => AMOUNT.test(raw.trim()) && !neighbours(raw);
