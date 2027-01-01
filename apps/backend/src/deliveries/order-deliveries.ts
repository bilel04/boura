import { ConflictException } from '@nestjs/common';
import { EntityManager, In } from 'typeorm';
import { canAnswer } from './delivery-rules';
import { Delivery, DeliveryStatus, FailureReason } from './entities/delivery.entity';

// La règle de reprise d'un arrêt par la boutique, pour tous ses écrans : un arrêt
// se clôt, il ne se supprime pas, et un envoi tardif du téléphone trouve encore à
// qui parler. Toujours appelé sous le verrou de la commande, que les actions du
// livreur prennent aussi.

const openStops = (manager: EntityManager, orderId: string | string[]) =>
  manager.find(Delivery, {
    where: { orderId: Array.isArray(orderId) ? In(orderId) : orderId, status: In([DeliveryStatus.ASSIGNED, DeliveryStatus.OUT]) },
    relations: { courier: true },
  });

export async function recall(manager: EntityManager, ids: string[]): Promise<void> {
  if (!ids.length) return;
  await manager.update(Delivery, { id: In(ids) }, {
    status: DeliveryStatus.FAILED, failureReason: FailureReason.RECALLED, closedAt: new Date(),
  });
}

/**
 * Une commande partie ne recule pas, ne se déplace pas et n'est pas déclarée
 * livrée à la place du livreur. Seule issue quand il ne peut plus répondre
 * (téléphone perdu) : couper son accès.
 */
export async function assertNotOut(manager: EntityManager, orderId: string): Promise<void> {
  const out = (await openStops(manager, orderId))
    .find((stop) => stop.status === DeliveryStatus.OUT && canAnswer(stop.courier!));
  if (out) throw new ConflictException(`La commande est en route avec ${out.courier!.name} : attendez sa réponse`);
}

/** La commande quitte sa tournée. */
export async function releaseDeliveries(manager: EntityManager, orderId: string): Promise<void> {
  await assertNotOut(manager, orderId);
  await recall(manager, (await openStops(manager, orderId)).map((stop) => stop.id));
}

/** Avant de la confier à un autre : les arrêts de qui ne peut plus répondre sont repris. */
export async function recallStranded(manager: EntityManager, orderIds: string[]): Promise<void> {
  if (!orderIds.length) return;
  const stranded = (await openStops(manager, orderIds)).filter((stop) => !canAnswer(stop.courier!));
  await recall(manager, stranded.map((stop) => stop.id));
}

/** Remise enregistrée par la boutique elle-même : l'arrêt n'est plus à faire. */
export async function closeByShop(manager: EntityManager, orderId: string): Promise<void> {
  await assertNotOut(manager, orderId);
  const stops = await openStops(manager, orderId);
  await recall(manager, stops.filter((stop) => stop.status === DeliveryStatus.ASSIGNED).map((stop) => stop.id));
  await manager.update(Delivery, { orderId, status: DeliveryStatus.OUT }, {
    status: DeliveryStatus.DELIVERED, closedAt: new Date(),
  });
}
