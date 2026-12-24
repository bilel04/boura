import type { EntityManager } from 'typeorm';
import { OrderPayment } from '../orders/entities/order-payment.entity';
import type { Order } from '../orders/entities/order.entity';

const cents = (amount: number) => Math.round(amount * 100);

/** Ce qu'il reste à recevoir sur une commande, en centimes. */
export const dueCents = (order: Pick<Order, 'finalAmount' | 'paidAmount'>) =>
  Math.max(0, cents(order.finalAmount) - cents(order.paidAmount));

/** Qui attend le bouquet, et à quel numéro. */
export const recipientOf = (order: Pick<Order, 'isGift' | 'recipientName' | 'recipientPhone' | 'customerName' | 'customerPhone'>) => ({
  name: (order.isGift && order.recipientName) || order.customerName,
  phone: (order.isGift && order.recipientPhone) || order.customerPhone,
});

/** Les espèces qu'un livreur n'a pas encore remises, en centimes. */
export async function heldCents(manager: EntityManager, courierId: string): Promise<number> {
  const row = await manager
    .createQueryBuilder(OrderPayment, 'p')
    .select('COALESCE(SUM(p.amount - COALESCE(p.discount_amount, 0)), 0)', 'total')
    .where('p.courier_id = :courierId AND p.handover_id IS NULL', { courierId })
    .getRawOne<{ total: string }>();
  return cents(Number(row?.total ?? 0));
}
