import type { OrderMessageKind } from '../jobs/job.types';
import { SHOP_NAMES } from '../common/shop';
import { paymentDeadline } from '../email/templates/format';
import { paymentInstructions } from '../email/templates/payment-request.template';
import { DeliveryType, Order, OrderStatus, PaymentChoice } from './entities/order.entity';

// Ce que la boutique dit à l'acheteur, à un seul endroit : l'e-mail et le message
// WhatsApp portent les mêmes phrases. Rien n'est tiré de l'heure courante, un envoi
// rejoué doit avoir le même contenu. La référence d'un mandat n'entre jamais ici.

export type MessageKind = OrderMessageKind | 'CONFIRMED' | 'REMINDER';

export const MESSAGE_TITLES: Record<MessageKind, string> = {
  RECEIVED: 'Commande reçue',
  REMINDER: 'Rappel de paiement',
  CONFIRMED: 'Commande confirmée',
  OUT: 'Commande en route',
  DELIVERED: 'Commande remise',
  CANCELLED: 'Commande annulée',
  REFUNDED: 'Remboursement',
  MOVED: 'Nouveau créneau',
};

export interface MessageFacts {
  order: Order;
  /** Nécessaire quand le paiement est attendu d'avance. */
  payTo?: { beneficiary: string; rib: string; iban?: string };
  handedOver?: { to?: string | null; at?: Date | null } | null;
  refund?: { amount: number; refundedAt: Date } | null;
}

const money = (amount: number) => `${amount.toFixed(3).replace('.', ',')} TND`;
const short = (order: Order) => `n° ${order.orderNumber.split('-').at(-1)}`;

/** La date est une colonne `date` : elle se lit sans fuseau. */
const day = (value: Date | string) =>
  new Date(`${String(value instanceof Date ? value.toISOString() : value).slice(0, 10)}T12:00:00Z`)
    .toLocaleDateString('fr-FR', { timeZone: 'UTC', weekday: 'long', day: 'numeric', month: 'long' });

const at = (date: Date) =>
  `${date.toLocaleDateString('fr-FR', { timeZone: 'Africa/Tunis', day: 'numeric', month: 'long' })} à ${date.toLocaleTimeString('fr-FR', { timeZone: 'Africa/Tunis', hour: '2-digit', minute: '2-digit' })}`;

/** « lundi 28 décembre entre 9 h et 12 h » */
function moment(order: Order): string {
  const hour = (value: string) => value.replace(/^0/, '').replace(':00', ' h').replace(':', ' h ');
  const when = order.slotStart && order.slotEnd
    ? ` entre ${hour(order.slotStart)} et ${hour(order.slotEnd)}`
    : order.deliveryTime ? ` à ${hour(order.deliveryTime)}` : '';
  return `${day(order.deliveryDate)}${when}`;
}

/** « retrait à Midoun, lundi 28 décembre entre 9 h et 12 h » */
function appointment(order: Order): string {
  const where = order.deliveryType === DeliveryType.MAGASIN ? `retrait à ${SHOP_NAMES[order.shop]}` : 'livraison';
  return `${where}, ${moment(order)}`;
}

/** Ce que reçoit la personne d'un cadeau : ni prix, ni nom de qui offre, ni note. */
export function recipientText(order: Order): string {
  const hello = order.recipientName ? `Bonjour ${order.recipientName},` : 'Bonjour,';
  const ask = order.deliveryType === DeliveryType.MAGASIN
    ? `des fleurs vous attendent chez Boura, à ${SHOP_NAMES[order.shop]}, ${moment(order)}. Pourrez-vous passer les chercher ?`
    : `Boura a des fleurs à vous remettre ${moment(order)}. Serez-vous à l’adresse prévue ?`;
  return `${hello} ${ask} Répondez à ce message pour nous le dire.`;
}

export const awaitsPayment = (order: Order) =>
  order.status === OrderStatus.AWAITING_PAYMENT && !!order.paymentDueAt;

/** Pourquoi les consignes de paiement ne peuvent pas partir : elles seraient incomplètes. */
export function missingPayTo(order: Order, payTo?: MessageFacts['payTo']): string | null {
  const choice = order.paymentChoice;
  if (choice !== PaymentChoice.BANK_TRANSFER && choice !== PaymentChoice.MONEY_TRANSFER) return null;
  const missing = [
    !payTo?.beneficiary && 'le bénéficiaire',
    choice === PaymentChoice.BANK_TRANSFER && !payTo?.rib && 'le RIB',
  ].filter(Boolean);
  return missing.length ? `Il manque ${missing.join(' et ')} dans les réglages : le message serait incomplet.` : null;
}

const due = (order: Order) => Math.max(0, Math.round((order.finalAmount - order.paidAmount) * 100)) / 100;

function payLines({ order, payTo }: MessageFacts): string[] {
  return paymentInstructions({
    choice: order.paymentChoice ?? PaymentChoice.SHOP,
    amountDue: due(order),
    orderNumber: order.orderNumber,
    beneficiary: payTo?.beneficiary ?? '',
    rib: payTo?.rib ?? '',
    iban: payTo?.iban,
  });
}

function moneyAfterCancel(order: Order): string | null {
  const paid = Math.round(order.paidAmount * 100);
  const refunded = Math.round((order.refundedAmount ?? 0) * 100);
  if (order.refundPending) return `${money((paid - refunded) / 100)} vous seront rendus : nous vous appelons.`;
  if (refunded <= 0) return paid > 0 ? `Les ${money(paid / 100)} encaissés ne sont pas remboursés.` : null;
  // Rendu en partie : le reste gardé se dit aussi
  const kept = paid > refunded ? ` Les ${money((paid - refunded) / 100)} restants ne sont pas remboursés.` : '';
  return `${money(refunded / 100)} vous ont été rendus.${kept}`;
}

export function messageLines(kind: MessageKind, facts: MessageFacts): string[] {
  const { order, handedOver, refund } = facts;
  const ref = short(order);
  switch (kind) {
    case 'RECEIVED': {
      const first = `Nous avons bien reçu votre commande ${ref} : ${appointment(order)}.`;
      // Une réservation sans article n'a pas encore de prix : les frais de zone n'en sont pas un
      const total = order.totalAmount > order.deliveryPrice && order.finalAmount > 0 ? `Total : ${money(order.finalAmount)}` : null;
      if (awaitsPayment(order)) {
        return [first, ...(total ? [`${total}.`] : []), `À payer avant le ${paymentDeadline(order.paymentDueAt!)} :`, ...payLines(facts)];
      }
      const terms = total
        ? [order.paidAmount > 0
            ? `${total}, dont ${money(due(order))} restent à payer à la remise.`
            : `${total}, à payer à la remise.`]
        : [];
      return [first, ...terms, 'Nous vous écrirons après validation par la boutique.'];
    }
    case 'REMINDER':
      return [
        `Petit rappel : le paiement de la commande ${ref} est attendu avant le ${paymentDeadline(order.paymentDueAt!)}.`,
        ...payLines(facts),
      ];
    case 'CONFIRMED':
      return [`Votre commande ${ref} est confirmée : ${appointment(order)}.`];
    case 'OUT':
      return [`Votre commande ${ref} est en route.`];
    case 'DELIVERED':
      return [
        handedOver?.to && handedOver.at
          ? `Votre commande ${ref} a été remise à ${handedOver.to} le ${at(handedOver.at)}.`
          : `Votre commande ${ref} a été remise.`,
        'Merci de votre confiance.',
      ];
    case 'CANCELLED': {
      const after = moneyAfterCancel(order);
      return [
        `La commande ${ref} est annulée.`,
        ...(order.cancelReason ? [`Motif : ${order.cancelReason.replace(/[.\s]+$/, '')}.`] : []),
        ...(after ? [after] : []),
      ];
    }
    case 'REFUNDED':
      return [`Nous vous avons rendu ${money(refund!.amount)} le ${refund!.refundedAt.toLocaleDateString('fr-FR', { timeZone: 'Africa/Tunis', day: 'numeric', month: 'long' })} pour la commande ${ref}.`];
    case 'MOVED':
      return [`Votre commande ${ref} est déplacée : ${appointment(order)}.`];
  }
}
