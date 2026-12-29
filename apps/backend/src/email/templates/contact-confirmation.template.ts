import { ContactDto } from '../dto/contact.dto';
import { greeting, panel } from './blocks';
import type { Brand } from './brand';
import { esc } from './esc';
import { layout } from './layout';

export function contactConfirmationHtml(dto: ContactDto, receivedAt: Date, brand: Brand): string {
  return layout({
    ...brand,
    title: 'Message bien reçu',
    preheader: 'Merci de nous avoir écrit. Nous vous répondons sous 24 à 48 heures.',
    question: 'Besoin d’une réponse urgente ?',
    rows: [
      greeting(
        dto.name,
        'Nous avons bien reçu votre message et nous vous en remercions.',
        `Vous recevrez notre réponse sous <strong>24 à 48 heures</strong> à l’adresse ${esc(dto.email)}.`,
      ),
      panel('Votre message', [
        { name: 'Sujet', content: dto.subject },
        { name: 'Date', content: receivedAt.toLocaleString('fr-TN', { timeZone: 'Africa/Tunis' }) },
        { name: 'Horaires de la boutique', content: 'Lun-Sam : 9h - 18h' },
      ]),
    ],
  });
}
export function contactConfirmationText(dto: ContactDto, receivedAt: Date, { contact }: Brand): string {
  return `
MESSAGE BIEN RECU !

Bonjour ${dto.name},

Nous avons bien reçu votre message et nous vous en remercions.
Notre équipe le traitera dans les plus brefs délais.

RECAPITULATIF:
Sujet: ${dto.subject}
Date: ${receivedAt.toLocaleString('fr-TN', { timeZone: 'Africa/Tunis' })}

Vous recevrez une réponse sous 24 à 48 heures à l'adresse: ${dto.email}

BESOIN D'UNE REPONSE URGENTE?
Téléphone: ${contact.phone}
Email: ${contact.email}
Horaires: Lun-Sam 9h-18h

À très bientôt,
L'équipe Boura

---
Boura - Fleuriste à Djerba Tunisie
boura.tn
  `.trim();
}
