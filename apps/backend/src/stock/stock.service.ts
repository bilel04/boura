import {
  BadRequestException,
  ConflictException,
  Injectable,
  Logger,
  NotFoundException,
} from '@nestjs/common';
import { DataSource, EntityManager, In } from 'typeorm';
import { syncBouquetStock } from '../bouquets/stock-status';
import { NotificationType } from '../notifications/entities/notification.entity';
import type { Notify } from '../notifications/notifications.service';
import type { UpdateStockDto } from '../products/dto/update-stock.dto';
import { Product } from '../products/entities/product.entity';
import {
  MovementType,
  StockMovement,
} from '../products/entities/stock-movements/stock-movements.entity';

// `reference_type` des mouvements de stock liés à une commande
const ORDER_STOCK_REFERENCE = 'ORDER';

export interface StockOrder {
  id: string;
  orderNumber: string;
}

/**
 * Seul service à écrire les quantités en stock et leur journal. Appelé pendant
 * une transaction, il ne lit et n'écrit que par le `manager` reçu. Les produits
 * sont toujours verrouillés dans l'ordre de leur identifiant.
 */
@Injectable()
export class StockService {
  private readonly logger = new Logger(StockService.name);

  constructor(private readonly dataSource: DataSource) {}

  /** Journalise le stock avec lequel un produit vient d'être créé. */
  async recordInitialStock(manager: EntityManager, product: Product): Promise<void> {
    if (product.stockQuantity <= 0) return;
    await manager.save(StockMovement, {
      productId: product.id,
      movementType: 'IN',
      quantity: product.stockQuantity,
      previousQuantity: 0,
      newQuantity: product.stockQuantity,
      reason: 'Stock initial à la création',
    });
  }

  /** Ajustement saisi par l'admin, avec les réglages du même formulaire. */
  async adjust(
    manager: EntityManager,
    productId: string,
    dto: UpdateStockDto,
    createdById: string,
  ): Promise<number> {
    const { quantity, operation, reason, maxStock, stockAlertThreshold, price, expectedQuantity } = dto;
    const product = await manager.findOne(Product, {
      where: { id: productId }, lock: { mode: 'pessimistic_write' },
    });
    if (!product) throw new NotFoundException(`Produit ${productId} introuvable`);

    if (operation === 'SET' && expectedQuantity != null && expectedQuantity !== product.stockQuantity) {
      throw new ConflictException('Le stock a changé. Rouvrez le produit pour le mettre à jour.');
    }
    let newStock: number;
    let movementType: MovementType;

    switch (operation) {
      case 'SET':
        newStock = quantity;
        movementType = 'ADJUSTMENT';
        break;

      case 'ADD':
        newStock = product.stockQuantity + quantity;
        movementType = 'IN';
        break;

      case 'SUBTRACT':
        newStock = product.stockQuantity - quantity;
        if (newStock < 0) {
          throw new BadRequestException(
            `Stock insuffisant. Stock actuel: ${product.stockQuantity}, demandé: ${quantity}`,
          );
        }
        movementType = 'OUT';
        break;

      default:
        throw new BadRequestException('Opération invalide');
    }

    const ceiling = maxStock === undefined ? product.maxStock : maxStock;
    if (ceiling != null && newStock > ceiling && (operation !== 'SUBTRACT' || maxStock !== undefined)) {
      throw new BadRequestException(`Le stock maximum (${ceiling}) serait dépassé`);
    }

    await manager.update(Product, productId, {
      stockQuantity: newStock,
      ...(maxStock !== undefined && { maxStock }),
      ...(stockAlertThreshold != null && { stockAlertThreshold }),
      ...(price != null && { price }),
    });

    if (newStock !== product.stockQuantity) {
      await manager.save(StockMovement, {
        productId,
        movementType,
        quantity: Math.abs(newStock - product.stockQuantity),
        previousQuantity: product.stockQuantity,
        newQuantity: newStock,
        reason,
        createdById,
      });
    }
    return newStock;
  }

  /**
   * Sort du stock les quantités d'une commande : toutes ou aucune. Alerte sur les
   * produits tombés sous leur seuil et met en rupture les bouquets concernés.
   */
  async takeForOrder(
    manager: EntityManager,
    order: StockOrder,
    needs: Map<string, number>,
    notify: Notify,
  ): Promise<void> {
    if (!needs.size) return;

    const productIds = [...needs.keys()];
    const products = await manager.find(Product, {
      where: { id: In(productIds) },
      order: { id: 'ASC' },
      lock: { mode: 'pessimistic_write' },
    });
    const short = products
      .filter((p) => p.stockQuantity < needs.get(p.id)!)
      .map((p) => `${p.name} (il en manque ${needs.get(p.id)! - p.stockQuantity})`);
    if (products.length !== productIds.length || short.length) {
      throw new BadRequestException(
        short.length ? `Stock insuffisant : ${short.join(', ')}` : 'Stock insuffisant : un produit n’existe plus',
      );
    }
    const productMap = new Map<string, Product>(
      products.map((p) => [p.id, p]),
    );

    // Une seule instruction pour tous les produits, sans valeur interpolée
    await manager.query(
      `UPDATE products
       SET stock_quantity = stock_quantity - d.qty
       FROM unnest($1::uuid[], $2::numeric[]) AS d(id, qty)
       WHERE products.id = d.id`,
      [productIds, [...needs.values()]],
    );

    const movements = [...needs.entries()].map(([productId, qty]) => {
      const product = productMap.get(productId);
      return manager.create(StockMovement, {
        productId,
        movementType: 'OUT' as MovementType,
        quantity: qty,
        previousQuantity: product?.stockQuantity ?? 0,
        newQuantity: Math.max(0, (product?.stockQuantity ?? 0) - qty),
        reason: `Commande ${order.orderNumber} : sortie de stock`,
        referenceType: ORDER_STOCK_REFERENCE,
        referenceId: order.id,
      });
    });

    await manager.insert(StockMovement, movements);

    for (const product of products) {
      const deducted = needs.get(product.id) ?? 0;
      const newQty = Math.max(0, product.stockQuantity - deducted);
      if (newQty <= product.stockAlertThreshold) {
        await notify(NotificationType.LOW_STOCK, {
          productId: product.id,
          productName: product.name,
          currentStock: newQty,
          threshold: product.stockAlertThreshold,
        });
      }
    }

    const { soldOut } = await syncBouquetStock(manager, { productIds });
    if (soldOut > 0) {
      this.logger.log(
        `${soldOut} bouquet(s) masqués (out_of_stock) suite au stock bas — commande ${order.orderNumber}`,
      );
    }

    this.logger.log(
      `Stock déduit pour commande ${order.orderNumber}`,
    );
  }

  /**
   * Rend au stock ce que la commande en a réellement sorti, d'après ses
   * mouvements : la composition d'un bouquet a pu changer depuis.
   */
  async returnForOrder(manager: EntityManager, order: StockOrder, cause = 'annulée'): Promise<void> {
    const rows = await manager.query<{ product_id: string; quantity: string }[]>(
      `SELECT product_id,
              SUM(CASE WHEN movement_type = 'OUT' THEN quantity ELSE -quantity END) AS quantity
       FROM stock_movements
       WHERE reference_type = $1 AND reference_id = $2
       GROUP BY product_id
       HAVING SUM(CASE WHEN movement_type = 'OUT' THEN quantity ELSE -quantity END) > 0`,
      [ORDER_STOCK_REFERENCE, order.id],
    );
    if (!rows?.length) return;

    const quantities = new Map(rows.map((row) => [row.product_id, Number(row.quantity)]));
    const products = await manager.find(Product, {
      where: { id: In([...quantities.keys()]) },
      order: { id: 'ASC' },
      lock: { mode: 'pessimistic_write' },
    });

    for (const product of products) {
      const quantity = quantities.get(product.id)!;
      const newQuantity = product.stockQuantity + quantity;
      await manager.update(Product, product.id, { stockQuantity: newQuantity });
      await manager.insert(StockMovement, {
        productId: product.id,
        movementType: 'IN',
        quantity,
        previousQuantity: product.stockQuantity,
        newQuantity,
        reason: `Commande ${order.orderNumber} ${cause}`,
        referenceType: ORDER_STOCK_REFERENCE,
        referenceId: order.id,
      });
    }

    await syncBouquetStock(manager, { productIds: products.map((product) => product.id) });
  }

  /** Accorde les bouquets au stock d'un produit, dans la transaction qui le change. */
  async syncBouquets(manager: EntityManager, productId: string): Promise<void> {
    const { soldOut, restored } = await syncBouquetStock(manager, {
      productIds: [productId],
    });
    if (soldOut + restored > 0) {
      this.logger.log(
        `Produit ${productId} : ${soldOut} bouquet(s) en rupture, ${restored} remis en vente`,
      );
    }
  }
}
