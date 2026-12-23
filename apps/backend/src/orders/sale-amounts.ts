import { BadRequestException } from '@nestjs/common';

/** Montants d'une vente saisie en boutique, calculés en centimes. */
interface Line {
  quantity: number;
  unitPrice: number;
}

const cents = (amount: number) => Math.round(amount * 100);
const itemsCents = (items: Line[]) =>
  items.reduce((sum, item) => sum + cents(item.quantity * item.unitPrice), 0);

/** Vente sur place : la remise ne dépasse pas la vente, ni l'encaissement le total. */
export function walkInAmounts(sale: {
  items: Line[];
  deliveryPrice: number;
  discountAmount?: number;
  paymentAmount: number;
}): { grossCents: number; discountCents: number; finalCents: number; receivedCents: number } {
  const grossCents = itemsCents(sale.items) + cents(sale.deliveryPrice);
  const discountCents = cents(sale.discountAmount ?? 0);
  if (discountCents > grossCents) {
    throw new BadRequestException('La remise dépasse le montant de la commande');
  }
  const finalCents = grossCents - discountCents;
  const receivedCents = cents(sale.paymentAmount);
  if (receivedCents > finalCents) {
    throw new BadRequestException('Le montant encaissé dépasse le total de la commande');
  }
  return { grossCents, discountCents, finalCents, receivedCents };
}

/** Confirmation d'une réservation : l'encaissement ne dépasse pas ce qui reste dû. */
export function confirmationAmounts(sale: {
  items: Line[];
  deliveryPrice: number;
  discountAmount: number;
  paidAmount: number;
  paymentAmount: number;
}): { totalCents: number; finalCents: number; paymentCents: number; paidCents: number } {
  const totalCents = itemsCents(sale.items) + cents(sale.deliveryPrice);
  const finalCents = Math.max(0, totalCents - cents(sale.discountAmount));
  const previousCents = cents(sale.paidAmount);
  const paymentCents = cents(sale.paymentAmount);
  if (paymentCents > Math.max(0, finalCents - previousCents)) {
    throw new BadRequestException('Le montant encaissé dépasse le solde de la commande');
  }
  return { totalCents, finalCents, paymentCents, paidCents: previousCents + paymentCents };
}
