import { ContactDto } from '../dto/contact.dto';
import { button, greeting, panel, quote } from './blocks';
import type { Brand } from './brand';
import { layout } from './layout';

/** Adressé à la boutique : pas de question en pied de page. */
export function contactEmailHtml(dto: ContactDto, receivedAt: Date, brand: Brand): string {
  return layout({
    ...brand,
    title: 'Nouveau message de contact',
    preheader: `${dto.name} : ${dto.subject}`,
    question: null,
    rows: [
      greeting(null, 'Vous avez reçu un message par le formulaire de contact du site.'),
      panel('Expéditeur', [
        { name: 'Nom', content: dto.name },
        { name: 'E-mail', content: dto.email },
        ...(dto.phone ? [{ name: 'Téléphone', content: dto.phone }] : []),
        { name: 'Sujet', content: dto.subject },
        { name: 'Date', content: receivedAt.toLocaleString('fr-TN', { timeZone: 'Africa/Tunis' }) },
      ]),
      quote('Message', dto.message),
      button(`mailto:${dto.email}?subject=Re: ${encodeURIComponent(dto.subject)}`, 'Répondre au client'),
    ],
  });
}
export function contactEmailText(dto: ContactDto, receivedAt: Date): string {
  return `
NOUVEAU MESSAGE DE CONTACT

Nom: ${dto.name}
Email: ${dto.email}
${dto.phone ? `Téléphone: ${dto.phone}\n` : ''}Sujet: ${dto.subject}
Date: ${receivedAt.toLocaleString('fr-TN', { timeZone: 'Africa/Tunis' })}

MESSAGE:
${dto.message}

---
Pour répondre au client: ${dto.email}
  `.trim();
}
