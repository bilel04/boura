import { orderConflict, OrderConflictCode } from '../common/order-conflict';
import { BadRequestException } from '@nestjs/common';
import { EntityManager, In } from 'typeorm';
import { Bouquet, BouquetStatus } from '../bouquets/entities/bouquet.entity';
import { Product } from '../products/entities/product.entity';
import { CustomCompositionItemDto, OrderItemDto } from './dto/create-order.dto';
import { OrderItem, ProductType } from './entities/order-item.entity';
import { reservedStock } from './order-stock';

/**
 * Articles d'une commande en ligne. Les prix viennent du catalogue : celui que
 * le visiteur a vu doit encore être le bon, et le stock suffire à toute la
 * commande.
 */
export async function buildWebOrderLines(
  manager: EntityManager,
  items: OrderItemDto[],
  /** Le stock ne compte que pour une livraison le jour même : les autres seront réassorties. */
  today: string | null,
): Promise<{ lines: OrderItem[]; sameDayAllowed: boolean }> {
  const bouquetIds = items.flatMap(item => item.bouquetId ? [item.bouquetId] : []);
  const productIds = items.flatMap(item =>
    item.customComposition?.map(component => component.productId) ?? [],
  );
  const bouquets = bouquetIds.length ? await manager.find(Bouquet, {
    where: { id: In(bouquetIds), status: BouquetStatus.AVAILABLE },
    relations: ['compositions', 'compositions.product'],
  }) : [];
  const products = productIds.length ? await manager.find(Product, {
    where: { id: In(productIds), isAvailable: true },
  }) : [];
  const bouquetMap = new Map(bouquets.map(bouquet => [bouquet.id, bouquet]));
  const productMap = new Map(products.map(product => [product.id, product]));
  // Ce que l'atelier doit encore préparer aujourd'hui n'est plus à vendre
  const demand = today ? await reservedStock(manager, today) : new Map<string, number>();
  const checkStock = (product: Product, quantity: number) => {
    const required = (demand.get(product.id) ?? 0) + quantity;
    if (today && required > product.stockQuantity) {
      throw new BadRequestException(`Stock insuffisant pour ${product.name}`);
    }
    demand.set(product.id, required);
  };

  const sameDayAllowed = items.every(
    item => item.productType === ProductType.BOUQUET && bouquetMap.get(item.bouquetId!)?.sameDayDelivery,
  );

  const lines = items.map(item => {
    let price = 0;
    let name = item.bouquetName;
    let composition: CustomCompositionItemDto[] | undefined;
    if (item.productType === ProductType.BOUQUET) {
      const bouquet = bouquetMap.get(item.bouquetId!);
      if (!bouquet || (bouquet.price == null && !bouquet.compositions.length)) {
        throw new BadRequestException('Ce bouquet est indisponible');
      }
      price = bouquet.calculated_price;
      name = bouquet.name;
      for (const part of bouquet.compositions) checkStock(part.product, part.quantity * item.quantity);
    } else {
      composition = (item.customComposition ?? []).map(part => {
        const product = productMap.get(part.productId);
        if (!product) throw new BadRequestException('Un composant est indisponible');
        checkStock(product, part.quantity * item.quantity);
        price += product.price * part.quantity;
        return { productId: product.id, productName: product.name, quantity: part.quantity, unitPrice: product.price };
      });
    }
    const unitPrice = Number(price.toFixed(2));
    if (unitPrice !== item.unitPrice) {
      throw orderConflict(OrderConflictCode.PRICE_CHANGED, 'Le prix a changé. Vérifiez le nouveau total avant de confirmer.');
    }
    return manager.create(OrderItem, {
      productType: item.productType, bouquetId: item.productType === ProductType.BOUQUET ? item.bouquetId : undefined,
      bouquetName: name, bouquetImage: item.bouquetImage, customComposition: composition,
      quantity: item.quantity, unitPrice, subtotal: unitPrice * item.quantity,
    });
  });
  return { lines, sameDayAllowed };
}
