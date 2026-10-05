import type { Bouquet, BouquetCardProps } from '@/lib/api/types';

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
export function transformBouquetToCard(bouquet: Bouquet): BouquetCardProps {
  return {
    id: bouquet.id,
    name: bouquet.name,
    description: bouquet.description,
    price: getBouquetPrice(bouquet),
    imageUrl: bouquet.images?.main,
    isFeatured: bouquet.isFeatured,
    isAvailable: bouquet.isAvailable,
    slug: bouquet.slug ?? bouquet.id,
  };
}

/**
 * Transforme un tableau de Bouquets en props pour ProductCard
 */
export function transformBouquetsToCards(bouquets: Bouquet[]): BouquetCardProps[] {
  return bouquets.map(transformBouquetToCard);
}