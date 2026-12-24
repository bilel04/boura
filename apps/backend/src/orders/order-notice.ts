import type { EntityManager } from 'typeorm';
import { enqueue } from '../jobs/enqueue';
import { JobType, OrderMessageKind } from '../jobs/job.types';
import { DeliveryType, Order } from './entities/order.entity';

/**
 * Le rendez-vous tel que le client le vit : jour, heures, et boutique pour un retrait
 * seulement. Deux valeurs différentes : il faut le prévenir. Cette règle sert à la
 * fois à annoncer un déplacement et à écarter une annonce devenue fausse.
 */
export function appointmentRef(
  order: Pick<Order, 'deliveryDate' | 'slotStart' | 'slotEnd' | 'shop' | 'deliveryType'>,
): string {
  const date = order.deliveryDate instanceof Date ? order.deliveryDate.toISOString() : String(order.deliveryDate);
  return [
    date.slice(0, 10),
    order.slotStart?.slice(0, 5) ?? '',
    order.slotEnd?.slice(0, 5) ?? '',
    order.deliveryType === DeliveryType.MAGASIN ? order.shop : '',
  ].join('|');
}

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
