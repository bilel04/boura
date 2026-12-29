import { button, greeting, progress, Step } from './blocks';
import type { Brand } from './brand';
import { esc } from './esc';
import { footerText, layout } from './layout';

export interface OrderMessagePayload extends Brand {
  customerEmail: string;
  customerName: string;
  orderNumber: string;
  title: string;
  /** La pastille sous le numéro. */
  status: string;
  /** La frise, quand la commande avance ; absente après une annulation ou un report. */
  step?: { current: Step['key']; delivery: boolean };
  /** Les phrases que WhatsApp porte aussi. */
  lines: string[];
  secureUrl: string;
}

const BUTTON = 'Suivre ma commande';

export function orderMessageText(p: OrderMessagePayload): string {
  return [
    p.title,
    `Commande ${p.orderNumber}`,
    '',
    `Bonjour ${p.customerName},`,
    '',
    ...p.lines,
    '',
    `${BUTTON} : ${p.secureUrl}`,
    '',
    ...footerText(p.contact),
  ].join('\n');
}

export function orderMessageHtml(p: OrderMessagePayload): string {
  return layout({
    title: p.title,
    preheader: p.lines[0] ?? p.title,
    orderNumber: p.orderNumber,
    status: p.status,
    imagesUrl: p.imagesUrl,
    contact: p.contact,
    rows: [
      greeting(p.customerName, ...p.lines.map(esc)),
      p.step ? progress(p.step.delivery, p.imagesUrl, p.step.current) : '',
      button(p.secureUrl, BUTTON),
    ],
  });
}