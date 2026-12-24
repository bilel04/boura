import type { Order } from './entities/order.entity';

export const TRACKING_DAYS = 90;

/**
 * Le suivi reste ouvert 90 jours après la remise ou l'annulation, et au-delà tant
 * que la boutique doit de l'argent. Vaut pour tous les accès publics à la commande.
 */
export const trackingExpired = (order: Pick<Order, 'closedAt' | 'refundPending'>, now = Date.now()) =>
  !!order.closedAt && !order.refundPending && now - order.closedAt.getTime() > TRACKING_DAYS * 86_400_000;
