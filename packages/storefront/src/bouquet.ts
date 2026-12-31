// Durée par défaut du badge « Nouveau » (décision D4) quand l'appelant n'en passe pas ; réglée depuis l'admin (voir use-settings).
export const NEW_BADGE_DAYS = 30;

const DAY_MS = 24 * 60 * 60 * 1000;

/** Vrai pendant `badgeDays` jours après la création du bouquet. */
export function isNewBouquet(
  createdAt: string,
  badgeDays: number = NEW_BADGE_DAYS,
  now: number = Date.now(),
): boolean {
  const created = new Date(createdAt).getTime();
  if (Number.isNaN(created)) return false;
  return now - created < badgeDays * DAY_MS;
}

/**
 * Prix d'origine à barrer, ou undefined. Ignoré quand il ne dépasse pas le prix
 * affiché : l'API le refuse déjà, mais un prix modifié depuis ne doit pas
 * afficher une « réduction » nulle ou négative.
 */
export function getCompareAtPrice(
  bouquet: { compareAtPrice?: number | null },
  price: number,
): number | undefined {
  const compareAt = bouquet.compareAtPrice;
  return compareAt != null && price > 0 && compareAt > price ? compareAt : undefined;
}

/** Prix affiché : saisi ou calculé ; 0 quand il est inconnu. */
export function getBouquetPrice(bouquet: { effectivePrice?: number | null; price?: number | null }): number {
  return bouquet.effectivePrice ?? bouquet.price ?? 0;
}

/** Les photos de la fiche, sans doublon : l'admin écrit la même en principale et en galerie. */
export function galleryOf(images?: { main?: string; gallery?: string[] } | null): string[] {
  return [...new Set([images?.main, ...(images?.gallery ?? [])].filter((src): src is string => !!src))];
}
