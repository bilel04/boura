import { greeting, panel } from './blocks';
import type { Brand } from './brand';
import { layout } from './layout';

export function contactConfirmationHtml(receivedAt: Date, brand: Brand): string {
  return layout({
    ...brand,
    title: 'Message bien reçu',
    preheader: 'Merci de nous avoir écrit. Nous vous répondons sous 24 à 48 heures.',
    question: 'Besoin d’une réponse urgente ?',
    rows: [
      // Rien de ce qui a été saisi : n'importe qui peut donner l'adresse d'un autre
      greeting(
        null,
        'Nous avons bien reçu votre message et nous vous en remercions.',
        'Vous recevrez notre réponse sous <strong>24 à 48 heures</strong>.',
      ),
      panel('Votre message', [
        { name: 'Date', content: receivedAt.toLocaleString('fr-TN', { timeZone: 'Africa/Tunis' }) },
        { name: 'Horaires de la boutique', content: 'Lun-Sam : 9h - 18h' },
      ]),
    ],
  });
}
export function contactConfirmationText(receivedAt: Date, { contact }: Brand): string {
  return `
MESSAGE BIEN RECU !

Bonjour,

Nous avons bien reçu votre message et nous vous en remercions.
Notre équipe le traitera dans les plus brefs délais.

RECAPITULATIF:
Date: ${receivedAt.toLocaleString('fr-TN', { timeZone: 'Africa/Tunis' })}

Vous recevrez une réponse sous 24 à 48 heures.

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
