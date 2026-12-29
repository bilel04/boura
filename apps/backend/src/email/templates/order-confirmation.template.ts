import { appointment, basket, button, greeting, multiline, orderSteps, progress, separator } from './blocks';
import { dayParts } from './format';
import { footerText, layout } from './layout';
import { basketText, details, heading, OrderReceivedPayload } from './order-received.template';

/** Les mêmes faits que « Commande reçue » ; le paiement n'y est pas redemandé. */
export type OrderConfirmationPayload = Omit<OrderReceivedPayload, 'payment'>;

const TITLE = 'Votre commande est confirmée';
const BUTTON = 'Suivre ma commande';
const INTRO = 'Merci pour votre confiance. La boutique a confirmé votre commande.';

export function orderConfirmationHtml(p: OrderConfirmationPayload): string {
  return layout({
    title: TITLE,
    preheader: INTRO,
    orderNumber: p.orderNumber,
    status: 'Confirmée',
    imagesUrl: p.imagesUrl,
    contact: p.contact,
    rows: [
      greeting(p.customerName, INTRO),
      progress(p.handover.mode === 'delivery', p.imagesUrl, 'confirmee'),
      separator(p.imagesUrl),
      p.amounts ? basket(p.items, p.amounts) : '',
      appointment({
        heading: heading(p),
        day: dayParts(p.day),
        details: details(p).map(([name, content]) => [name, multiline(content)]),
      }),
      button(p.secureUrl, BUTTON),
    ],
  });
}

export function orderConfirmationText(p: OrderConfirmationPayload): string {
  const day = dayParts(p.day);
  const steps = orderSteps(p.handover.mode === 'delivery')
    .map((step) => (step.key === 'confirmee' ? `[${step.label}]` : step.label))
    .join(' > ');
  return [
    TITLE,
    `Commande ${p.orderNumber}`,
    '',
    `Bonjour ${p.customerName},`,
    '',
    INTRO,
    '',
    `Suivi : ${steps}`,
    '',
    ...basketText(p),
    heading(p).toUpperCase(),
    `Date : ${day.weekday} ${day.number} ${day.monthYear}`,
    ...details(p).map(([name, content]) => `${name} : ${content.split(/\r?\n/).join(', ')}`),
    '',
    `${BUTTON} : ${p.secureUrl}`,
    '',
    ...footerText(p.contact),
  ].join('\n');
}