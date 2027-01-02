import { BadRequestException } from '@nestjs/common';

/** Montants des commandes, calculés en centimes. */
interface Line {
  quantity: number;
  unitPrice: number;
}

export const cents = (amount: number) => Math.round(amount * 100);
const itemsCents = (items: Line[]) =>
  items.reduce((sum, item) => sum + cents(item.quantity * item.unitPrice), 0);

/** Une remise porte sur les articles : la livraison reste due. */
function refuseBeyondItems(discountCents: number, itemsTotalCents: number) {
  if (discountCents > itemsTotalCents) {
    throw new BadRequestException('La remise dépasse le montant des articles');
  }
}

/** Vente sur place : la remise ne dépasse pas les articles, ni l'encaissement le total. */
export function walkInAmounts(sale: {
  items: Line[];
  deliveryPrice: number;
  discountAmount?: number;
  paymentAmount: number;
}): { grossCents: number; discountCents: number; finalCents: number; receivedCents: number } {
  const grossCents = itemsCents(sale.items) + cents(sale.deliveryPrice);
  const discountCents = cents(sale.discountAmount ?? 0);
  refuseBeyondItems(discountCents, itemsCents(sale.items));
  const finalCents = grossCents - discountCents;
  const receivedCents = cents(sale.paymentAmount);
  if (receivedCents > finalCents) {
    throw new BadRequestException('Le montant encaissé dépasse le total de la commande');
  }
  return { grossCents, discountCents, finalCents, receivedCents };
}

/** Confirmation d'une réservation : mêmes limites, sur ce qui reste dû. */
export function confirmationAmounts(sale: {
  items: Line[];
  deliveryPrice: number;
  discountAmount: number;
  paidAmount: number;
  paymentAmount: number;
}): { totalCents: number; finalCents: number; paymentCents: number; paidCents: number } {
  const totalCents = itemsCents(sale.items) + cents(sale.deliveryPrice);
  refuseBeyondItems(cents(sale.discountAmount), itemsCents(sale.items));
  const finalCents = totalCents - cents(sale.discountAmount);
  const previousCents = cents(sale.paidAmount);
  const paymentCents = cents(sale.paymentAmount);
  if (paymentCents > Math.max(0, finalCents - previousCents)) {
    throw new BadRequestException('Le montant encaissé dépasse le solde de la commande');
  }
  return { totalCents, finalCents, paymentCents, paidCents: previousCents + paymentCents };
}

/**
 * Remise accordée après la saisie. Le total final courant intègre déjà les
 * remises faites sur des paiements ; la nouvelle remplace la précédente sans
 * descendre sous ce qui est déjà encaissé.
 */
export function discountAmounts(order: {
  totalAmount: number;
  deliveryPrice?: number;
  finalAmount: number;
  discountAmount: number;
  paidAmount: number;
}, discountAmount: number): { discountCents: number; finalCents: number; paidCents: number } {
  const baseCents = Math.round((order.finalAmount + order.discountAmount) * 100);
  const paidCents = cents(order.paidAmount);
  const discountCents = cents(discountAmount);
  // La base compte la livraison et a déjà perdu les remises des encaissements
  refuseBeyondItems(discountCents, Math.max(0, baseCents - cents(order.deliveryPrice ?? 0)));
  if (discountCents > Math.max(0, baseCents - paidCents)) {
    throw new BadRequestException('La remise dépasse le reste à payer');
  }
  return { discountCents, finalCents: baseCents - discountCents, paidCents };
}
