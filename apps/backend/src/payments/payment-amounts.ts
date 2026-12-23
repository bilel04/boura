import { Order, OrderSource } from '../orders/entities/order.entity';
import { PaymentStatus } from '../orders/enums/payment-status.enum';

// Historical web totals store merchandise only. Staff-entered totals include delivery.
export function grossOrderAmount(order: Order): number {
  const webOrder = order.orderSource === OrderSource.APP && !order.createdBy;
  return order.totalAmount + (webOrder ? order.deliveryPrice : 0);
}

/** Statut de paiement d'une vente, d'après ce qui a été encaissé sur son total. */
export function paymentStatusFor(paidCents: number, finalCents: number): PaymentStatus {
  if (paidCents >= finalCents) return PaymentStatus.PAID;
  return paidCents > 0 ? PaymentStatus.PARTIAL : PaymentStatus.PENDING;
}
