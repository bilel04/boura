import type { PaymentRequestKind as JobKind } from '../../jobs/job.types';
import { PaymentChoice } from '../../orders/entities/order.entity';
import { button, greeting, paymentBlock } from './blocks';
import type { Brand } from './brand';
import { esc } from './esc';
import { money } from './format';
import { footerText, layout } from './layout';
import { paymentContent, ReceivedPayment } from './order-received.template';

/** Les consignes à la commande passent par l'e-mail « Commande reçue ». */
type PaymentRequestKind = Exclude<JobKind, 'INSTRUCTIONS'>;

export interface PaymentRequestPayload extends Brand {
  kind: PaymentRequestKind;
  customerEmail: string;
  customerName: string;
  orderNumber: string;
  payment: Exclude<ReceivedPayment, { method: 'HANDOVER' }>;
  amountDue: number;
  secureUrl: string;
}

/** Les consignes en phrases simples, que WhatsApp reprend. */
interface Instructions {
  choice: PaymentChoice;
  amountDue: number;
  beneficiary: string;
  rib: string;
  iban?: string;
  orderNumber: string;
}
export const PAYMENT_SUBJECTS: Record<PaymentRequestKind, string> = {
  REMINDER: 'Rappel : paiement attendu',
  REJECTED: 'Votre mandat n’a pas pu être retiré',
};

const INTRO: Record<PaymentRequestKind, string> = {
  REMINDER: 'Nous n’avons pas encore reçu votre paiement.',
  REJECTED: 'L’agence a refusé la référence de votre mandat. Vérifiez-la et saisissez-la à nouveau sur la page de suivi.',
};

export function paymentInstructions(p: Instructions): string[] {
  const amount = `${p.amountDue.toFixed(3)} TND`;
  if (p.choice === PaymentChoice.BANK_TRANSFER) {
    return [
      `Faites un virement de ${amount}.`,
      `Bénéficiaire : ${p.beneficiary}`,
      `RIB : ${p.rib}`,
      ...(p.iban ? [`IBAN : ${p.iban}`] : []),
      `Indiquez ${p.orderNumber} en motif.`,
    ];
  }
  if (p.choice === PaymentChoice.MONEY_TRANSFER) {
    return [
      `Envoyez un mandat Western Union ou MoneyGram. Nous devons recevoir ${amount}, en dinars : le change et les frais sont à la charge de l’expéditeur.`,
      `Bénéficiaire : ${p.beneficiary}`,
      'Saisissez ensuite la référence du mandat sur la page de suivi. Ne l’envoyez pas par e-mail.',
    ];
  }
  return [`Réglez ${amount} à la boutique avant la remise.`];
}

const BUTTON = 'Suivre ma commande';

export function paymentRequestText(p: PaymentRequestPayload): string {
  const content = paymentContent(p.payment, p.orderNumber);
  return [
    PAYMENT_SUBJECTS[p.kind],
    `Commande ${p.orderNumber}`,
    '',
    `Bonjour ${p.customerName},`,
    '',
    INTRO[p.kind],
    '',
    content.heading.toUpperCase(),
    `${content.amountName} : ${money(p.amountDue)}`,
    ...content.lines,
    '',
    `${BUTTON} : ${p.secureUrl}`,
    '',
    ...footerText(p.contact),
  ].join('\n');
}

export function paymentRequestHtml(p: PaymentRequestPayload): string {
  const content = paymentContent(p.payment, p.orderNumber);
  return layout({
    title: PAYMENT_SUBJECTS[p.kind],
    preheader: INTRO[p.kind],
    orderNumber: p.orderNumber,
    status: 'En attente de paiement',
    imagesUrl: p.imagesUrl,
    contact: p.contact,
    rows: [
      greeting(p.customerName, esc(INTRO[p.kind])),
      paymentBlock({ ...content, amount: p.amountDue, details: content.html, imagesUrl: p.imagesUrl }),
      button(p.secureUrl, BUTTON),
    ],
  });
}