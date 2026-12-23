import { confirmationAmounts, discountAmounts, walkInAmounts } from './order-amounts';

const items = [{ quantity: 3, unitPrice: 0.1 }, { quantity: 1, unitPrice: 19.7 }];

describe('montants d’une vente sur place', () => {
  it('additionne au centime les articles, la livraison et la remise', () => {
    expect(walkInAmounts({ items, deliveryPrice: 7.5, discountAmount: 2.5, paymentAmount: 10 }))
      .toEqual({ grossCents: 2750, discountCents: 250, finalCents: 2500, receivedCents: 1000 });
  });

  it('refuse une remise ou un encaissement d’un centime de trop', () => {
    expect(() => walkInAmounts({ items, deliveryPrice: 0, discountAmount: 20.01, paymentAmount: 0 }))
      .toThrow('La remise dépasse');
    expect(() => walkInAmounts({ items, deliveryPrice: 0, paymentAmount: 20.01 }))
      .toThrow('dépasse le total');
  });
});

describe('montants d’une confirmation', () => {
  const sale = { items, deliveryPrice: 0, discountAmount: 0, paidAmount: 5 };

  it('ajoute l’encaissement à ce qui était déjà payé', () => {
    expect(confirmationAmounts({ ...sale, paymentAmount: 15 }))
      .toEqual({ totalCents: 2000, finalCents: 2000, paymentCents: 1500, paidCents: 2000 });
  });

  it('refuse d’encaisser plus que le solde', () => {
    expect(() => confirmationAmounts({ ...sale, paymentAmount: 15.01 })).toThrow('dépasse le solde');
  });

  it('ne rend pas un total négatif quand la remise dépasse la vente', () => {
    expect(confirmationAmounts({ ...sale, discountAmount: 30, paymentAmount: 0 }))
      .toMatchObject({ finalCents: 0, paidCents: 500 });
  });
});

describe('montants d’une remise', () => {
  // Total 100, remise de 10 déjà accordée, puis 5 remis sur un paiement
  const order = { finalAmount: 85, discountAmount: 10, paidAmount: 70 };

  it('remplace la remise précédente en gardant celles des paiements', () => {
    expect(discountAmounts(order, 25)).toEqual({ discountCents: 2500, finalCents: 7000, paidCents: 7000 });
  });

  it('ne descend pas sous l’encaissement', () => {
    expect(() => discountAmounts(order, 25.01)).toThrow('dépasse le reste à payer');
  });
});
