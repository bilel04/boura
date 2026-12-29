import { orderMessageView } from './order-message-view';
import type { MessageFacts } from './order-messages';

const where = {
  day: '2026-12-29', recipientName: 'Ines Trabelsi',
  handover: { mode: 'delivery' as const, address: '8 rue des Oliviers', zone: 'Midoun' },
};
const order = { slotStart: '14:00', slotEnd: '18:00', paidAmount: 0, refundedAmount: 0, refundPending: false, cancelReason: 'Événement annulé.' };
const facts = (extra = {}) => ({ order: { ...order, ...extra } }) as unknown as MessageFacts;
const view = (kind: 'OUT' | 'CANCELLED', extra = {}, queuedAt = '2026-12-29T09:00:00Z') =>
  orderMessageView(kind, facts(extra), where, new Date(queuedAt));

describe('la mise en page des messages d’étape', () => {
  it('ne dit « Aujourd’hui » que si le départ a lieu le jour de la livraison, à Tunis', () => {
    expect(view('OUT').card).toMatchObject({ value: 'Aujourd’hui', sub: 'Mardi 29 décembre, entre 14 h et 18 h' });
    expect(view('OUT', {}, '2026-12-28T23:30:00Z').card?.value).toBe('Aujourd’hui');
    expect(view('OUT', {}, '2026-12-28T09:00:00Z').card).toMatchObject({ value: 'Mardi 29 décembre', sub: 'Entre 14 h et 18 h' });
  });

  it.each([
    [{}, 'Motif de l’annulation', 'Événement annulé', undefined],
    [{ paidAmount: 183, refundPending: true }, 'Montant à vous rendre', '183,000 TND', 'Nous vous appelons.'],
    [{ paidAmount: 183, refundedAmount: 183 }, 'Montant rendu', '183,000 TND', 'Remboursement effectué'],
    [{ paidAmount: 183, refundedAmount: 100 }, 'Montant rendu', '100,000 TND', 'Les 83,000 TND restants ne sont pas remboursés.'],
    [{ paidAmount: 183 }, 'Montant encaissé', '183,000 TND', 'Il n’est pas remboursé.'],
  ])('dit ce que devient l’argent d’une annulation (%j)', (extra, label, value, sub) => {
    const { card } = view('CANCELLED', extra);
    expect(card).toMatchObject({ label, value });
    expect(card?.sub).toBe(sub);
  });
});
