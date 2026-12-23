import { Logger, NotFoundException } from '@nestjs/common';
import { EntityManager } from 'typeorm';
import { BouquetComposition } from '../bouquets/entities/bouquet-composition.entity';
import { Bouquet, BouquetStatus } from '../bouquets/entities/bouquet.entity';
import { uniqueBouquetSlug } from '../bouquets/unique-slug';
import { Category } from '../categories/entities/category.entity';
import { CustomCompositionItemDto, OrderItemDto, SaveBouquetDto } from './dto/create-order.dto';
import { OrderItem, ProductType } from './entities/order-item.entity';

const logger = new Logger('SaleLines');

/**
 * Enregistre les articles d'une vente saisie en boutique, au prix saisi. Une
 * composition à garder devient un bouquet du catalogue.
 */
export async function insertSaleLines(
  manager: EntityManager,
  orderId: string,
  items: OrderItemDto[],
): Promise<void> {
  const lines: OrderItem[] = [];
  for (const item of items) {
    let productType = item.productType ?? ProductType.BOUQUET;
    let bouquetId = item.bouquetId;
    let bouquetName = item.bouquetName;
    let customComposition = item.customComposition;

    if (item.saveBouquet && item.productType === ProductType.CUSTOM && item.customComposition?.length) {
      const bouquet = await saveBouquet(manager, item.saveBouquet, item.customComposition);
      productType = ProductType.BOUQUET;
      bouquetId = bouquet.id;
      bouquetName = bouquet.name;
      customComposition = undefined;
    }

    lines.push(
      manager.create(OrderItem, {
        orderId,
        productType,
        bouquetId,
        bouquetName,
        bouquetImage: item.bouquetImage,
        customComposition,
        quantity: item.quantity,
        unitPrice: item.unitPrice,
        subtotal: item.quantity * item.unitPrice,
      }),
    );
  }
  if (lines.length > 0) {
    await manager.insert(OrderItem, lines);
  }
}

async function saveBouquet(
  manager: EntityManager,
  dto: SaveBouquetDto,
  composition: CustomCompositionItemDto[],
): Promise<Bouquet> {
  const category = await manager.findOne(Category, {
    where: { id: dto.categoryId },
  });

  if (!category) {
    throw new NotFoundException(`Catégorie ${dto.categoryId} introuvable`);
  }

  const compositionTotal = composition.reduce(
    (sum, c) => sum + c.unitPrice * c.quantity,
    0,
  );

  const bouquet = manager.create(Bouquet, {
    name: dto.name,
    slug: await uniqueBouquetSlug(manager, dto.name),
    description: dto.description ?? '',
    categoryId: dto.categoryId,
    price: dto.price ?? compositionTotal,
    status: BouquetStatus.AVAILABLE,
    isFeatured: false,
  });

  const savedBouquet = await manager.save(bouquet);

  await manager.insert(
    BouquetComposition,
    composition.map((comp) =>
      manager.create(BouquetComposition, {
        bouquetId: savedBouquet.id,
        productId: comp.productId,
        quantity: comp.quantity,
      }),
    ),
  );

  logger.log(
    `Bouquet "${savedBouquet.name}" (${savedBouquet.id}) créé depuis composition commande`,
  );

  return savedBouquet;
}
