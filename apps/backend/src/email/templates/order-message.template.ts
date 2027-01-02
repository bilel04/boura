import { button, Card, closingLine, greeting, statusCard, Step, stepTracker } from './blocks';
import type { Brand } from './brand';
import { esc } from './esc';
import { footerText, layout } from './layout';

/** Ce que l'e-mail montre d'une étape. */
export interface OrderMessageView {
  title: string;
  intro: string;
  card?: Card;
  /** La frise, quand la commande avance ; absente après une annulation ou un report. */
  step?: { current: Step['key']; delivery: boolean };
  button: string;
  closing?: string;
}

export interface OrderMessagePayload extends Brand, OrderMessageView {
  customerEmail: string;
  customerName: string;
  orderNumber: string;
  /** Les phrases que WhatsApp porte aussi : la version texte et l'aperçu. */
  lines: string[];
  secureUrl: string;
}

export function orderMessageText(p: OrderMessagePayload): string {
  return [
    p.title,
    `Commande ${p.orderNumber}`,
    '',
    `Bonjour ${p.customerName},`,
    '',
    ...p.lines,
    '',
    `${p.button} : ${p.secureUrl}`,
    '',
    ...footerText(p.contact),
  ].join('\n');
}

export function orderMessageHtml(p: OrderMessagePayload): string {
  return layout({
    title: p.title,
    preheader: p.lines[0] ?? p.title,
    orderNumber: `n° ${p.orderNumber.split('-').at(-1)}`,
    imagesUrl: p.imagesUrl,
    contact: p.contact,
    rows: [
      greeting(p.customerName, esc(p.intro)),
      p.card ? statusCard(p.card) : '',
      p.step ? stepTracker(p.step.delivery, p.step.current) : '',
      button(p.secureUrl, p.button),
      p.closing ? closingLine(p.closing) : '',
    ],
  });
}
