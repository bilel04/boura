import type { Product } from '../products/entities/product.entity';
import type { PublicProductDto } from '../products/dto/product.response.dto';
import type { PublicBouquetDto } from './dto/bouquet.response.dto';
import type { Bouquet } from './entities/bouquet.entity';

/**
 * Ce que le site voit d'un bouquet, champ par champ : une colonne ajoutée à une
 * entité n'est pas publiée tant qu'elle n'est pas recopiée ici.
 */
function toPublicProduct(product: Product): PublicProductDto {
  return {
    id: product.id,
    name: product.name,
    description: product.description,
    price: product.price,
    unit: product.unit,
    images: product.images,
    isAvailable: product.isAvailable,
    createdAt: product.createdAt,
    updatedAt: product.updatedAt,
  };
}

export function toPublicBouquet(bouquet: Bouquet): PublicBouquetDto {
  const { category } = bouquet;
  return {
    id: bouquet.id,
    categoryId: bouquet.categoryId,
    name: bouquet.name,
    slug: bouquet.slug,
    description: bouquet.description,
    price: bouquet.price,
    compareAtPrice: bouquet.compareAtPrice,
    badge: bouquet.badge,
    sameDayDelivery: bouquet.sameDayDelivery,
    isFeatured: bouquet.isFeatured,
    status: bouquet.status,
    images: bouquet.images,
    createdAt: bouquet.createdAt,
    updatedAt: bouquet.updatedAt,
    isAvailable: bouquet.isAvailable,
    deliverableToday: bouquet.deliverableToday,
    effectivePrice: bouquet.effectivePrice,
    category: category && {
      id: category.id,
      name: category.name,
      slug: category.slug,
      description: category.description,
      imageUrl: category.imageUrl,
      displayOrder: category.displayOrder,
      isActive: category.isActive,
      createdAt: category.createdAt,
      updatedAt: category.updatedAt,
    },
    compositions: bouquet.compositions?.map((composition) => ({
      id: composition.id,
      bouquetId: composition.bouquetId,
      productId: composition.productId,
      quantity: composition.quantity,
      product: toPublicProduct(composition.product),
    })),
    colors: bouquet.colors?.map(({ id, name, slug, hex }) => ({ id, name, slug, hex })),
  };
}
