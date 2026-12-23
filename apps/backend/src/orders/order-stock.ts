import { BadRequestException } from '@nestjs/common';
import { EntityManager, In, IsNull } from 'typeorm';
import { Bouquet } from '../bouquets/entities/bouquet.entity';
import type { Notify } from '../notifications/notifications.service';
import type { StockOrder, StockService } from '../stock/stock.service';
import { OrderItem, ProductType } from './entities/order-item.entity';
import { Order, OrderStatus } from './entities/order.entity';

/** Quantités de produits que demande une commande, d'après ses articles. */
export async function orderStockNeeds(
  manager: EntityManager,
  orderId: string,
): Promise<Map<string, number>> {
  const order = await manager.findOne(Order, {
    where: { id: orderId },
    relations: ['items'],
  });
  return itemsStockNeeds(manager, order?.items ?? []);
}

/**
 * Tiges promises pour aujourd'hui mais pas encore sorties du stock : les
 * commandes confirmées que l'atelier n'a pas commencées.
 */
export async function reservedStock(manager: EntityManager, date: string): Promise<Map<string, number>> {
  const orders = await manager.find(Order, {
    where: { status: OrderStatus.CONFIRMED, stockTakenAt: IsNull(), deliveryDate: date as unknown as Date },
    relations: ['items'],
  });
  return itemsStockNeeds(manager, orders.flatMap((order) => order.items));
}

async function itemsStockNeeds(manager: EntityManager, items: OrderItem[]): Promise<Map<string, number>> {
  const needs = new Map<string, number>();
  if (!items.length) return needs;

  // La composition des bouquets, en une requête
  const bouquetIds = items
    .filter((item) => item.productType === ProductType.BOUQUET && item.bouquetId)
    .map((item) => item.bouquetId!);
  const bouquets = bouquetIds.length
    ? await manager.find(Bouquet, { where: { id: In(bouquetIds) }, relations: ['compositions'] })
    : [];
  const bouquetMap = new Map(bouquets.map((bouquet) => [bouquet.id, bouquet]));

  const add = (productId: string, quantity: number) =>
    needs.set(productId, (needs.get(productId) ?? 0) + quantity);

  for (const item of items) {
    if (item.productType === ProductType.BOUQUET && item.bouquetId) {
      const bouquet = bouquetMap.get(item.bouquetId);
      if (!bouquet) throw new BadRequestException('Bouquet manquant lors de la confirmation');
      for (const part of bouquet.compositions) add(part.productId, part.quantity * item.quantity);
    } else if (item.productType === ProductType.CUSTOM && item.customComposition?.length) {
      for (const part of item.customComposition) add(part.productId, part.quantity * item.quantity);
    }
  }
  return needs;
}

/** Sort du stock les tiges d'une commande confirmée. */
export async function takeOrderStock(
  stock: StockService,
  manager: EntityManager,
  order: StockOrder,
  notify: Notify,
): Promise<void> {
  await stock.takeForOrder(manager, order, await orderStockNeeds(manager, order.id), notify);
}
