import { ContactDto } from '../dto/contact.dto';
import { button, greeting, statusCard } from './blocks';
import type { Brand } from './brand';
import { longMoment } from './format';
import { layout } from './layout';

/** Adressé à la boutique : pas de question en pied de page. */
export function contactEmailHtml(dto: ContactDto, receivedAt: Date, brand: Brand): string {
  return layout({
    ...brand,
    title: 'Nouveau message',
    subtitle: 'Formulaire du site',
    preheader: `${dto.name} : ${dto.subject}`,
    question: null,
    rows: [
      greeting(null, 'Un client vous a écrit depuis le site.'),
      statusCard({
        label: 'Sujet',
        value: dto.subject,
        body: dto.message,
        rows: [
          { name: 'De', content: dto.name, strong: true },
          { name: 'E-mail', content: dto.email, href: `mailto:${dto.email}` },
          ...(dto.phone ? [{ name: 'Téléphone', content: dto.phone, href: `tel:${dto.phone.replace(/[^\d+]/g, '')}` }] : []),
          { name: 'Reçu', content: longMoment(receivedAt) },
        ],
      }),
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
