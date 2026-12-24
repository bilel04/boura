import type { EntityManager } from 'typeorm';
import { enqueue } from '../jobs/enqueue';
import { JobType } from '../jobs/job.types';
import { Order, OrderStatus } from '../orders/entities/order.entity';
import { createStatusEvent } from '../orders/status-history';

/** Le paiement attendu est là : la commande est confirmée et le client prévenu. */
export async function confirmPaidOrder(manager: EntityManager, orderId: string, userId?: string): Promise<void> {
  const order = await manager.findOneOrFail(Order, {
    where: { id: orderId },
    select: { id: true, status: true, statusHistory: true },
    loadEagerRelations: false,
  });
  if (order.status !== OrderStatus.AWAITING_PAYMENT) return;
  await manager.update(Order, orderId, {
    status: OrderStatus.CONFIRMED,
    statusHistory: [...(order.statusHistory ?? []), createStatusEvent(OrderStatus.CONFIRMED, 'Paiement reçu', userId)],
  });
  await enqueue(manager, JobType.ORDER_CONFIRMATION, { orderId }, `order-confirmation:${orderId}`);
}
