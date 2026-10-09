import type { Bouquet, BouquetCardProps } from '@/lib/api/types';
import { getCompareAtPrice, isNewBouquet } from '@/lib/promotion';

/**
 * Prix à afficher : le prix effectif de l'API, qui couvre aussi les bouquets
 * dont le prix vient des compositions. 0 quand aucun prix n'est connu.
 */
export function getBouquetPrice(bouquet: Bouquet): number {
  return Number(bouquet.effectivePrice ?? bouquet.price ?? 0);
}

/**
 * Transforme un Bouquet API en props pour ProductCard
 */
export function transformBouquetToCard(
  bouquet: Bouquet,
  newBadgeDays?: number,
): BouquetCardProps {
  const price = getBouquetPrice(bouquet);
  return {
    id: bouquet.id,
    name: bouquet.name,
    description: bouquet.description,
    price,
    compareAtPrice: getCompareAtPrice(bouquet, price),
    badge: bouquet.badge?.trim() || undefined,
    isNew: isNewBouquet(bouquet.createdAt, newBadgeDays),
    deliverableToday: bouquet.deliverableToday === true,
    imageUrl: bouquet.images?.main,
    isFeatured: bouquet.isFeatured,
    isAvailable: bouquet.isAvailable,
    slug: bouquet.slug ?? bouquet.id,
  };
}

/**
 * Transforme un tableau de Bouquets en props pour ProductCard
 */
export function transformBouquetsToCards(
  bouquets: Bouquet[],
  newBadgeDays?: number,
): BouquetCardProps[] {
  return bouquets.map((bouquet) => transformBouquetToCard(bouquet, newBadgeDays));
}