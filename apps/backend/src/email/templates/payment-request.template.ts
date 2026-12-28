import type { PaymentRequestKind as JobKind } from '../../jobs/job.types';
import { PaymentChoice } from '../../orders/entities/order.entity';
import { esc } from './esc';

/** Les consignes à la commande passent par l'e-mail « Commande reçue ». */
type PaymentRequestKind = Exclude<JobKind, 'INSTRUCTIONS'>;

export interface PaymentRequestPayload {
  kind: PaymentRequestKind;
  customerEmail: string;
  customerName: string;
  orderNumber: string;
  choice: PaymentChoice;
  amountDue: number;
  dueAt: Date;
  beneficiary: string;
  rib: string;
  iban?: string;
  secureUrl: string;
}

export const PAYMENT_SUBJECTS: Record<PaymentRequestKind, string> = {
  REMINDER: 'Rappel : paiement attendu',
  REJECTED: 'Votre mandat n’a pas pu être retiré',
};

const INTRO: Record<PaymentRequestKind, string> = {
  REMINDER: 'Nous n’avons pas encore reçu votre paiement.',
  REJECTED: 'L’agence a refusé la référence de votre mandat. Vérifiez-la et saisissez-la à nouveau sur la page de suivi.',
};

export function paymentInstructions(
  p: Pick<PaymentRequestPayload, 'choice' | 'amountDue' | 'beneficiary' | 'rib' | 'iban' | 'orderNumber'>,
): string[] {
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

export const paymentDeadline = (dueAt: Date) =>
  `${dueAt.toLocaleDateString('fr-TN', { timeZone: 'Africa/Tunis', weekday: 'long', day: 'numeric', month: 'long' })} à ${dueAt.toLocaleTimeString('fr-TN', { timeZone: 'Africa/Tunis', hour: '2-digit', minute: '2-digit', hourCycle: 'h23' })} (heure de Tunis)`;

export function paymentRequestText(p: PaymentRequestPayload): string {
  return [
    `Bonjour ${p.customerName},`,
    '',
    INTRO[p.kind],
    `Commande ${p.orderNumber}`,
    '',
    ...paymentInstructions(p),
    '',
    `Sans paiement avant le ${paymentDeadline(p.dueAt)}, la commande sera annulée.`,
    '',
    `Suivre votre commande : ${p.secureUrl}`,
    '',
    'Boura, fleuriste à Djerba',
  ].join('\n');
}

export function paymentRequestHtml(p: PaymentRequestPayload): string {
  return `<!DOCTYPE html>
<html>
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
</head>
<body style="font-family: Arial, sans-serif; line-height: 1.6; color: #333; background-color: #f4f4f4; margin: 0; padding: 0;">
  <div style="max-width: 600px; margin: 20px auto; background: white; border-radius: 8px; overflow: hidden;">
    <div style="background: #277475; color: white; padding: 24px 20px; text-align: center;">
      <h1 style="margin: 0; font-size: 22px;">${esc(PAYMENT_SUBJECTS[p.kind])}</h1>
      <p style="margin: 6px 0 0;">Commande ${esc(p.orderNumber)}</p>
    </div>
    <div style="padding: 24px 20px;">
      <p>Bonjour ${esc(p.customerName)},</p>
      <p>${esc(INTRO[p.kind])}</p>
      <div style="background: #f0f7f4; border: 2px solid #277475; border-radius: 8px; padding: 16px 20px;">
        ${paymentInstructions(p).map((line) => `<p style="margin: 4px 0;">${esc(line)}</p>`).join('\n        ')}
      </div>
      <p>Sans paiement avant le <strong>${esc(paymentDeadline(p.dueAt))}</strong>, la commande sera annulée.</p>
      <p style="text-align: center;">
        <a href="${p.secureUrl}" style="display: inline-block; background: #277475; color: white; padding: 14px 32px; text-decoration: none; border-radius: 25px; font-weight: bold;">Suivre ma commande</a>
      </p>
    </div>
    <div style="background: #f9f9f9; padding: 16px; text-align: center; font-size: 12px; color: #777;">Boura - Fleuriste à Djerba Tunisie</div>
  </div>
</body>
</html>`;
}
