import {
  Amounts, appointment, basket, button, CANCELLATION, coordinates, deadlineBox, greeting, ItemLine, multiline,
  orderSteps, paidLabel, paymentBlock, PaymentIcon, progress, sentence, separator,
} from './blocks';
import { esc } from './esc';
import { dayParts, money, paymentDeadline } from './format';
import { Contact, footerText, layout } from './layout';

/** Comment l'argent est attendu. `HANDOVER` : à la remise ; `cash` seulement si le client l'a dit. */
export type ReceivedPayment =
  | { method: 'HANDOVER'; cash: boolean }
  | { method: 'SHOP'; shop: string; address: string; dueAt: Date }
  | { method: 'BANK_TRANSFER'; beneficiary: string; rib: string; iban?: string; dueAt: Date }
  | { method: 'MONEY_TRANSFER'; beneficiary: string; dueAt: Date };

export interface OrderReceivedPayload {
  customerEmail: string;
  customerName: string;
  orderNumber: string;
  items: ItemLine[];
  /** Absent : réservation sans prix. */
  amounts: Amounts | null;
  /** AAAA-MM-JJ */
  day: string;
  slot: string | null;
  handover:
    | { mode: 'delivery'; address: string; zone: string }
    | { mode: 'pickup'; shop: string; address: string };
  recipientName: string | null;
  payment: ReceivedPayment;
  /** Sans barre finale. */
  imagesUrl: string;
  secureUrl: string;
  contact: Contact;
}

export const orderReceivedSubject = (p: Pick<OrderReceivedPayload, 'orderNumber'>) =>
  `Nous avons bien reçu votre commande ${p.orderNumber}`;

const TITLE = 'Nous avons bien reçu votre commande';
const BUTTON = 'Suivre ma commande';
const INTRO = [
  'Merci pour votre confiance. Votre commande nous est bien parvenue. Elle ',
  'n’est pas encore confirmée',
  ' : nous vous écrirons dès qu’elle le sera.',
] as const;
// Sans référence saisie à l'échéance, la commande est annulée même si le mandat est parti
const MANDATE_DEADLINE = 'Mandat envoyé et référence saisie avant le';
const MANDATE_CANCELLATION = 'Sans la référence saisie avant cette date, la commande sera annulée.';
const MANDATE_HOW = 'Envoyez votre mandat par Western Union ou MoneyGram. Le change et les frais d’envoi sont à votre charge.';
const MANDATE_REFERENCE = 'Après l’envoi, saisissez la référence sur la page de suivi. Ne l’envoyez pas par e-mail.';

/** Le reste à payer ; `null` quand il n'y a rien à demander. */
const due = (p: OrderReceivedPayload) => (p.amounts && p.amounts.due > 0 ? p.amounts.due : null);

function preheader(p: OrderReceivedPayload): string {
  const amount = due(p);
  if (amount === null) return 'Pas encore confirmée. Nous vous écrirons dès qu’elle le sera.';
  const total = money(amount);
  switch (p.payment.method) {
    case 'HANDOVER':
      return `Pas encore confirmée. Montant à régler ${p.payment.cash ? 'en espèces ' : ''}à la remise : ${total}.`;
    case 'SHOP':
      return `Pas encore confirmée. Montant à régler en boutique : ${total}.`;
    case 'BANK_TRANSFER':
      return `Pas encore confirmée. Voici les coordonnées pour votre virement de ${total}.`;
    case 'MONEY_TRANSFER':
      return `Pas encore confirmée. Mandat à envoyer et référence à saisir avant le ${paymentDeadline(p.payment.dueAt)}.`;
  }
}

interface PaymentContent {
  icon: PaymentIcon;
  heading: string;
  amountName: string;
  html: string;
  lines: string[];
}

export function paymentContent(payment: ReceivedPayment, orderNumber: string): PaymentContent {
  switch (payment.method) {
    case 'HANDOVER': {
      const how = payment.cash ? 'À régler en espèces au moment de la remise.' : 'À régler au moment de la remise.';
      return {
        icon: 'especes',
        heading: payment.cash ? 'Paiement en espèces' : 'Paiement à la remise',
        amountName: 'Montant à préparer',
        html: sentence(how),
        lines: [how],
      };
    }
    case 'SHOP': {
      const deadline = paymentDeadline(payment.dueAt);
      return {
        icon: 'boutique',
        heading: 'Paiement en boutique',
        amountName: 'Montant à régler',
        html: sentence(`À régler dans notre boutique&nbsp;:<br>${esc(payment.shop)}${payment.address ? `<br>${multiline(payment.address)}` : ''}`)
          + deadlineBox('Date limite de paiement', deadline),
        lines: [
          `Dans notre boutique : ${[payment.shop, ...payment.address.split(/\r?\n/)].filter(Boolean).join(', ')}`,
          `DATE LIMITE DE PAIEMENT : ${deadline}`,
          CANCELLATION,
        ],
      };
    }
    case 'BANK_TRANSFER': {
      const deadline = paymentDeadline(payment.dueAt);
      // Sans IBAN, inutile de préciser d'où part le virement
      const rib = payment.iban ? 'RIB (virement depuis la Tunisie)' : 'RIB';
      const entries = [
        { name: 'Bénéficiaire', content: payment.beneficiary },
        { name: rib, content: payment.rib, size: 15 },
        ...(payment.iban ? [{ name: 'IBAN (virement depuis l’étranger)', content: payment.iban, size: 15 }] : []),
      ];
      return {
        icon: 'virement',
        heading: 'Paiement par virement',
        amountName: 'Montant à virer',
        html: coordinates(entries)
          + sentence(`Indiquez <strong style="white-space:nowrap;">${esc(orderNumber)}</strong> en motif du virement.`)
          + sentence('Ce montant doit arriver <strong>en dinars et en entier</strong>&nbsp;: le change et les frais sont à votre charge.')
          + deadlineBox('Date limite de paiement', deadline),
        lines: [
          ...entries.map(({ name, content }) => `${name} : ${content}`),
          `Indiquez ${orderNumber} en motif du virement.`,
          'Ce montant doit arriver en dinars et en entier : le change et les frais sont à votre charge.',
          `DATE LIMITE DE PAIEMENT : ${deadline}`,
          CANCELLATION,
        ],
      };
    }
    case 'MONEY_TRANSFER': {
      const deadline = paymentDeadline(payment.dueAt);
      return {
        icon: 'mandat',
        heading: 'Paiement par mandat',
        amountName: 'Montant à recevoir, en dinars',
        html: sentence(MANDATE_HOW.replace('Western Union', '<strong>Western Union</strong>').replace('MoneyGram', '<strong>MoneyGram</strong>'))
          + coordinates([{ name: 'Bénéficiaire', content: payment.beneficiary }])
          + sentence(MANDATE_REFERENCE)
          + deadlineBox(MANDATE_DEADLINE, deadline, MANDATE_CANCELLATION),
        lines: [
          MANDATE_HOW,
          `Bénéficiaire : ${payment.beneficiary}`,
          MANDATE_REFERENCE,
          `${MANDATE_DEADLINE.toUpperCase()} : ${deadline}`,
          MANDATE_CANCELLATION,
        ],
      };
    }
  }
}

/** Libellé et valeur du créneau et du lieu, en texte simple (les adresses gardent leurs lignes). */
export function details(p: Pick<OrderReceivedPayload, 'handover' | 'recipientName' | 'slot'>): [string, string][] {
  const { handover, recipientName } = p;
  const place: [string, string] = handover.mode === 'delivery'
    ? ['Adresse', [handover.address, handover.zone].filter(Boolean).join('\n')]
    : ['Boutique', [handover.shop, handover.address].filter(Boolean).join('\n')];
  const rows: [string, string][] = [
    ['Créneau', p.slot ?? ''],
    // L'acheteur seul reçoit cet e-mail : la personne servie n'y est que nommée
    ...(handover.mode === 'delivery' ? [['Destinataire', recipientName ?? ''], place] : [place, ['Destinataire', recipientName ?? '']]) as [string, string][],
  ];
  return rows.filter(([, content]) => content.trim());
}

export const heading = (p: Pick<OrderReceivedPayload, 'handover'>) => (p.handover.mode === 'delivery' ? 'Livraison' : 'Retrait en boutique');

export function orderReceivedHtml(p: OrderReceivedPayload): string {
  const amount = due(p);
  const payment = amount === null ? null : paymentContent(p.payment, p.orderNumber);
  return layout({
    title: TITLE,
    preheader: preheader(p),
    orderNumber: p.orderNumber,
    status: 'En attente de confirmation',
    imagesUrl: p.imagesUrl,
    contact: p.contact,
    rows: [
      greeting(p.customerName, `${INTRO[0]}<strong>${INTRO[1]}</strong>${INTRO[2].replace(' :', '&nbsp;:')}`),
      progress(p.handover.mode === 'delivery', p.imagesUrl),
      separator(p.imagesUrl),
      p.amounts ? basket(p.items, p.amounts) : '',
      appointment({
        heading: heading(p),
        day: dayParts(p.day),
        details: details(p).map(([name, content]) => [name, multiline(content)]),
      }),
      payment && amount !== null
        ? paymentBlock({ ...payment, amount, details: payment.html, imagesUrl: p.imagesUrl })
        : '',
      button(p.secureUrl, BUTTON),
    ],
  });
}

export function basketText({ items, amounts }: Pick<OrderReceivedPayload, 'items' | 'amounts'>): string[] {
  if (!amounts) return [];
  return [
    'VOTRE COMMANDE',
    ...items.map((item) => `- ${item.name} : ${item.quantity} × ${money(item.unitPrice)} = ${money(item.subtotal)}`),
    `Sous-total : ${money(amounts.subtotal)}`,
    ...(amounts.delivery > 0 ? [`Livraison : ${money(amounts.delivery)}`] : []),
    ...(amounts.discount > 0 ? [`Remise : - ${money(amounts.discount)}`] : []),
    `TOTAL : ${money(amounts.total)}`,
    ...(amounts.paid > 0 ? [`${paidLabel(amounts)} : - ${money(amounts.paid)}`] : []),
    ...(amounts.paid > 0 && amounts.due > 0 ? [`Reste à payer : ${money(amounts.due)}`] : []),
    '',
  ];
}

export function orderReceivedText(p: OrderReceivedPayload): string {
  const amount = due(p);
  const payment = amount === null ? null : paymentContent(p.payment, p.orderNumber);
  const day = dayParts(p.day);
  const steps = orderSteps(p.handover.mode === 'delivery')
    .map((step, index) => (index ? step.label : `[${step.label}]`))
    .join(' > ');
  return [
    TITLE,
    `Commande ${p.orderNumber}`,
    '',
    `Bonjour ${p.customerName},`,
    '',
    INTRO.join(''),
    '',
    `Suivi : ${steps}`,
    '',
    ...basketText(p),
    heading(p).toUpperCase(),
    `Date : ${day.weekday} ${day.number} ${day.monthYear}`,
    ...details(p).map(([name, content]) => `${name} : ${content.split(/\r?\n/).join(', ')}`),
    '',
    ...(payment && amount !== null
      ? [payment.heading.toUpperCase(), `${payment.amountName} : ${money(amount)}`, ...payment.lines, '']
      : []),
    `${BUTTON} : ${p.secureUrl}`,
    '',
    ...footerText(p.contact),
  ].join('\n');
}
