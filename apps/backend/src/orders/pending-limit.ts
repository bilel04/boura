import { EntityManager } from 'typeorm';
import { orderConflict, OrderConflictCode } from '../common/order-conflict';
import { shopDay } from '../common/shop-day';
import { OrderSource, OrderStatus } from './entities/order.entity';

export const MAX_PENDING_WEB_ORDERS = 3;

/**
 * Une commande du site prend une place avant d'être validée : un même téléphone ou
 * e-mail n'en garde pas plus de trois à la fois, pour qu'un créneau ne se remplisse
 * pas de fausses commandes. Les saisies de l'équipe ne comptent pas, ni les
 * commandes dont la date est passée.
 */
export async function assertPendingLimit(manager: EntityManager, email: string, phone: string): Promise<void> {
  // Deux envois simultanés du même client passent l'un après l'autre ; toujours dans le même ordre
  for (const key of [`order-email:${email}`, `order-phone:${phone}`].sort()) {
    await manager.query('SELECT pg_advisory_xact_lock(hashtextextended($1, 0))', [key]);
  }
  const [{ count }] = await manager.query<{ count: number }[]>(
    `SELECT COUNT(*)::int AS count FROM orders
     WHERE order_source = $1 AND status = ANY($2) AND delivery_date >= $3
       AND (LOWER(customer_email) = $4 OR customer_phone = $5)`,
    [OrderSource.APP, [OrderStatus.PENDING, OrderStatus.AWAITING_PAYMENT], shopDay(), email, phone],
  );
  if (count >= MAX_PENDING_WEB_ORDERS) {
    throw orderConflict(
      OrderConflictCode.TOO_MANY_PENDING,
      `Vous avez déjà ${MAX_PENDING_WEB_ORDERS} commandes en attente. Appelez la boutique pour en passer une autre.`,
    );
  }
}
