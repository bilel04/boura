import { PaymentStatus } from '../orders/enums/payment-status.enum';

/** Statut de paiement d'une vente, d'après ce qui a été encaissé sur son total. */
export function paymentStatusFor(paidCents: number, finalCents: number): PaymentStatus {
  if (paidCents >= finalCents) return PaymentStatus.PAID;
  return paidCents > 0 ? PaymentStatus.PARTIAL : PaymentStatus.PENDING;
}
