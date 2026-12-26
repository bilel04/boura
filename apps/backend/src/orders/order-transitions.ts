import { OrderStatus } from './entities/order.entity';

/** Statuts qu'une commande peut prendre à partir de chacun. */
const ALLOWED_TRANSITIONS: Record<OrderStatus, OrderStatus[]> = {
  [OrderStatus.DRAFT]: [OrderStatus.CONFIRMED, OrderStatus.CANCELLED],
  [OrderStatus.PENDING]: [OrderStatus.CONFIRMED, OrderStatus.CANCELLED],
  [OrderStatus.AWAITING_PAYMENT]: [OrderStatus.CONFIRMED, OrderStatus.CANCELLED],
  [OrderStatus.CONFIRMED]: [OrderStatus.PREPARING, OrderStatus.CANCELLED],
  // L'atelier peut revenir d'un pas tant que la commande n'est pas partie
  [OrderStatus.PREPARING]: [OrderStatus.READY, OrderStatus.CONFIRMED, OrderStatus.CANCELLED],
  [OrderStatus.READY]: [OrderStatus.DELIVERED, OrderStatus.PREPARING, OrderStatus.CANCELLED],
  [OrderStatus.DELIVERED]: [],
  [OrderStatus.CANCELLED]: [],
};

/** Ce qu'il reste à livrer : ni en attente de confirmation, ni déjà remis, ni annulé. */
export const TO_DELIVER_STATUSES = [OrderStatus.CONFIRMED, OrderStatus.PREPARING, OrderStatus.READY];

export function canTransition(from: OrderStatus, to: OrderStatus): boolean {
  return ALLOWED_TRANSITIONS[from].includes(to);
}

/** Les tiges ne sont plus intactes : à l'annulation, seul l'admin sait ce qu'elles deviennent. */
export function preparationStarted(status: OrderStatus): boolean {
  return status === OrderStatus.PREPARING || status === OrderStatus.READY;
}
