import type { Bouquet } from '@/lib/api/types';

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
  bouquet: Pick<Bouquet, 'compareAtPrice'>,
  price: number,
): number | undefined {
  if (bouquet.compareAtPrice === null || bouquet.compareAtPrice === undefined) {
    return undefined;
  }
  // Les colonnes decimal arrivent en chaînes.
  const compareAt = Number(bouquet.compareAtPrice);
  return price > 0 && compareAt > price ? compareAt : undefined;
}
