import type { Bouquet, BouquetCardProps } from '@/lib/api/types';

/**
 * Transforme un Bouquet API en props pour ProductCard
 */
export function transformBouquetToCard(bouquet: Bouquet): BouquetCardProps {
  return {
    id: bouquet.id,
    name: bouquet.name,
    description: bouquet.description,
    price: bouquet.price,
    imageUrl: bouquet.images?.main,
    isFeatured: bouquet.is_featured,
    isAvailable: bouquet.is_available,
    slug: bouquet.slug,
  };
}

/**
 * Transforme un tableau de Bouquets en props pour ProductCard
 */
export function transformBouquetsToCards(bouquets: Bouquet[]): BouquetCardProps[] {
  return bouquets.map(transformBouquetToCard);
}