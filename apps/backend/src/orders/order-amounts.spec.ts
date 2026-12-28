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

  it('refuse une remise supérieure aux articles au lieu de ramener le total à zéro', () => {
    expect(() => confirmationAmounts({ ...sale, discountAmount: 20.01, paymentAmount: 0 }))
      .toThrow('dépasse le montant des articles');
  });
});

describe('montants d’une remise', () => {
  // Total 100, remise de 10 déjà accordée, puis 5 remis sur un paiement
  const order = { totalAmount: 100, finalAmount: 85, discountAmount: 10, paidAmount: 70 };

  it('remplace la remise précédente en gardant celles des paiements', () => {
    expect(discountAmounts(order, 25)).toEqual({ discountCents: 2500, finalCents: 7000, paidCents: 7000 });
  });

  it('ne descend pas sous l’encaissement', () => {
    expect(() => discountAmounts(order, 25.01)).toThrow('dépasse le reste à payer');
  });

  it('ne dépasse pas les articles, même quand la livraison reste à payer', () => {
    const delivered = { totalAmount: 110, deliveryPrice: 10, finalAmount: 110, discountAmount: 0, paidAmount: 0 };
    expect(discountAmounts(delivered, 100)).toMatchObject({ finalCents: 1000 });
    expect(() => discountAmounts(delivered, 100.01)).toThrow('dépasse le montant des articles');
  });

  it('compte les remises des encaissements dans ce plafond', () => {
    // 1 TND encaissé avec 5 TND de remise : il reste 95 TND d'articles à remettre au plus
    const collected = { totalAmount: 110, deliveryPrice: 10, finalAmount: 105, discountAmount: 0, paidAmount: 1 };
    expect(discountAmounts(collected, 95)).toMatchObject({ finalCents: 1000 });
    expect(() => discountAmounts(collected, 95.01)).toThrow('dépasse le montant des articles');
  });
});

describe('une remise porte sur les articles', () => {
  const delivered = { items: [{ quantity: 1, unitPrice: 100 }], deliveryPrice: 10, paymentAmount: 0 };

  it('laisse la livraison due à la vente et à la confirmation', () => {
    expect(walkInAmounts({ ...delivered, discountAmount: 100 }).finalCents).toBe(1000);
    expect(confirmationAmounts({ ...delivered, discountAmount: 100, paidAmount: 0 }).finalCents).toBe(1000);
  });

  it('refuse un centime de plus que les articles', () => {
    expect(() => walkInAmounts({ ...delivered, discountAmount: 100.01 })).toThrow('dépasse le montant des articles');
    expect(() => confirmationAmounts({ ...delivered, discountAmount: 100.01, paidAmount: 0 }))
      .toThrow('dépasse le montant des articles');
  });
});
