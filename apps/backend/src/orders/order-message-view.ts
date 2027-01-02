import type { OrderMessageView } from '../email/templates/order-message.template';
import { longDay, longMoment, money, slotBetween } from '../email/templates/format';
import type { OrderReceivedPayload } from '../email/templates/order-received.template';
import type { OrderMessageKind } from '../jobs/job.types';
import type { MessageFacts } from './order-messages';

type Kind = Exclude<OrderMessageKind, 'RECEIVED'>;
type Where = Pick<OrderReceivedPayload, 'day' | 'handover' | 'recipientName'>;

const TRACK = 'Suivre ma commande';
const SEE = 'Voir ma commande';

const cents = (amount: number) => Math.round(amount * 100);

function place({ handover }: Where) {
  return handover.mode === 'delivery'
    ? { name: 'Adresse', content: [handover.address, handover.zone].filter((part) => part.trim()).join(', ') }
    : { name: 'Boutique', content: [handover.shop, ...handover.address.split(/\r?\n/)].filter(Boolean).join(', ') };
}

const rows = (where: Where, recipient: boolean) => [
  ...(recipient && where.recipientName ? [{ name: 'Pour', content: where.recipientName, strong: true }] : []),
  ...(place(where).content ? [place(where)] : []),
];

/** Ce qu'une annulation dit de l'argent, puis de son motif. */
function cancelledCard({ order }: MessageFacts): OrderMessageView['card'] {
  const paid = cents(order.paidAmount);
  const refunded = cents(order.refundedAmount ?? 0);
  const reason = order.cancelReason?.replace(/[.\s]+$/, '');
  const amount = (value: number) => money(value / 100);
  const card = order.refundPending
    ? { label: 'Montant à vous rendre', value: amount(paid - refunded), sub: 'Nous vous appelons.' }
    : refunded > 0
      ? {
          label: 'Montant rendu',
          value: amount(refunded),
          sub: paid > refunded ? `Les ${amount(paid - refunded)} restants ne sont pas remboursés.` : 'Remboursement effectué',
        }
      : paid > 0
        ? { label: 'Montant encaissé', value: amount(paid), sub: 'Il n’est pas remboursé.' }
        : null;
  if (card) return { ...card, rows: reason ? [{ name: 'Motif', content: reason }] : [] };
  return reason ? { label: 'Motif de l’annulation', value: reason } : undefined;
}

/**
 * La mise en page d'un message d'étape. `queuedAt` date le départ : rien n'est tiré
 * de l'heure courante, un envoi rejoué doit avoir le même contenu.
 */
export function orderMessageView(kind: Kind, facts: MessageFacts, where: Where, queuedAt: Date): OrderMessageView {
  const { order, handedOver, refund } = facts;
  const delivery = where.handover.mode === 'delivery';
  const slot = slotBetween(order.slotStart ?? order.deliveryTime, order.slotEnd);
  switch (kind) {
    case 'MOVED':
      return {
        title: 'Nouveau créneau',
        intro: `Votre ${delivery ? 'livraison a été déplacée' : 'retrait a été déplacé'}. Voici le nouvel horaire.`,
        card: {
          label: `Nouveau créneau de ${delivery ? 'livraison' : 'retrait'}`,
          value: longDay(where.day),
          sub: slot,
          rows: rows(where, true),
        },
        button: TRACK,
      };
    case 'OUT': {
      const today = queuedAt.toLocaleDateString('en-CA', { timeZone: 'Africa/Tunis' }) === where.day;
      const when = slot && slot.charAt(0).toLowerCase() + slot.slice(1);
      return {
        title: 'Commande en route',
        intro: 'Vos fleurs ont quitté la boutique.',
        card: {
          label: 'Livraison prévue',
          value: today ? 'Aujourd’hui' : longDay(where.day),
          sub: today ? [longDay(where.day), when].filter(Boolean).join(', ') : slot,
          rows: rows(where, true),
        },
        step: { current: 'en-route', delivery },
        button: TRACK,
      };
    }
    case 'DELIVERED':
      return {
        title: delivery ? 'Commande livrée' : 'Commande remise',
        intro: delivery ? 'Vos fleurs sont bien arrivées.' : 'Vos fleurs ont été retirées.',
        card: handedOver?.to && handedOver.at
          ? { label: 'Remise à', value: handedOver.to, sub: longMoment(handedOver.at), rows: rows(where, false) }
          : undefined,
        step: { current: 'remise', delivery },
        button: TRACK,
        closing: 'Merci de votre confiance.',
      };
    case 'CANCELLED':
      return { title: 'Commande annulée', intro: 'Votre commande a été annulée.', card: cancelledCard(facts), button: SEE };
    case 'REFUNDED':
      return {
        title: 'Remboursement',
        intro: 'Nous vous avons remboursé.',
        card: { label: 'Montant rendu', value: money(refund!.amount), sub: `Le ${longMoment(refund!.refundedAt).split(' à ')[0].toLowerCase()}` },
        button: SEE,
      };
  }
}
