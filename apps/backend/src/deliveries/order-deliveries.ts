import { ConflictException } from '@nestjs/common';
import { EntityManager, In } from 'typeorm';
import { accessOpen } from '../users/entities/user.entity';
import { Delivery, DeliveryStatus, FailureReason } from './entities/delivery.entity';

// Ce que la fiche commande et l'atelier doivent à la tournée. Toujours appelé
// sous le verrou de la commande, que les actions du livreur prennent aussi.

/**
 * Une commande partie ne recule pas et ne se déplace pas. Seule issue quand le
 * livreur ne peut plus répondre (téléphone perdu) : couper son accès, puis
 * replanifier, ce qui reprend l'arrêt.
 */
export async function releaseDeliveries(manager: EntityManager, orderId: string): Promise<void> {
  const open = await manager.find(Delivery, {
    where: { orderId, status: In([DeliveryStatus.ASSIGNED, DeliveryStatus.OUT]) },
    relations: { courier: true },
  });
  for (const delivery of open) {
    if (delivery.status === DeliveryStatus.ASSIGNED) {
      await manager.delete(Delivery, delivery.id);
    } else if (accessOpen(delivery.courier!)) {
      throw new ConflictException(`La commande est en route avec ${delivery.courier!.name} : attendez sa réponse`);
    } else {
      await manager.update(Delivery, delivery.id, {
        status: DeliveryStatus.FAILED, failureReason: FailureReason.RECALLED, closedAt: new Date(),
      });
    }
  }
}

/** La commande a changé sans reculer : un arrêt parti bloque le retour en préparation. */
export async function assertNotOut(manager: EntityManager, orderId: string): Promise<void> {
  const [out] = await manager.find(Delivery, {
    where: { orderId, status: DeliveryStatus.OUT }, relations: { courier: true },
  });
  if (out && accessOpen(out.courier!)) {
    throw new ConflictException(`La commande est en route avec ${out.courier!.name} : attendez sa réponse`);
  }
}

/** Remise enregistrée par la boutique elle-même : l'arrêt n'est plus à faire. */
export async function closeByShop(manager: EntityManager, orderId: string): Promise<void> {
  await manager.delete(Delivery, { orderId, status: DeliveryStatus.ASSIGNED });
  await manager.update(Delivery, { orderId, status: DeliveryStatus.OUT }, {
    status: DeliveryStatus.DELIVERED, closedAt: new Date(),
  });
}
