import type { EntityManager } from 'typeorm';
import { enqueue } from '../jobs/enqueue';
import { JobType, OrderMessageKind } from '../jobs/job.types';
import type { Order } from './entities/order.entity';

/** Le créneau annoncé par un message de déplacement : jour, heure, boutique. */
export const slotRef = (order: Pick<Order, 'deliveryDate' | 'slotStart' | 'shop'>) =>
  `${String(order.deliveryDate instanceof Date ? order.deliveryDate.toISOString() : order.deliveryDate).slice(0, 10)}|${order.slotStart?.slice(0, 5) ?? ''}|${order.shop}`;

/** La confirmation détaillée, une seule fois par commande. */
export async function announceConfirmed(manager: EntityManager, orderId: string): Promise<void> {
  await enqueue(manager, JobType.ORDER_CONFIRMATION, { orderId }, `order-confirmation:${orderId}`);
}

/**
 * Inscrit un message au client dans la transaction du changement. `once` distingue
 * les occurrences : sans elle, l'étape n'est dite qu'une fois par commande.
 */
export async function announce(
  manager: EntityManager,
  orderId: string,
  kind: OrderMessageKind,
  { ref, once }: { ref?: string; once?: string } = {},
): Promise<void> {
  await enqueue(
    manager, JobType.ORDER_MESSAGE, { orderId, kind, ...(ref ? { ref } : {}) },
    `order-message:${kind}:${orderId}${once ? `:${once}` : ''}`,
  );
}
