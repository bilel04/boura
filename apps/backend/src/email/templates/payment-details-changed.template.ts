import { greeting, statusCard } from './blocks';
import type { Brand } from './brand';
import { longMoment } from './format';
import { layout } from './layout';

export interface PaymentDetailsChangedPayload {
  author: string;
  changedAt: Date;
  changes: { label: string; previous: string; next: string }[];
}

const INTRO = 'Les coordonnées de paiement montrées aux clients ont été modifiées.';
const WARNING = 'Si ce changement ne vient pas de vous, changez votre mot de passe et rétablissez le compte dans l’admin, Réglages.';
const shown = (value: string) => value || 'aucun';

/** Adressé à la boutique : pas de question en pied de page. */
export function paymentDetailsChangedHtml(p: PaymentDetailsChangedPayload, brand: Brand): string {
  return layout({
    ...brand,
    title: 'Paiement modifié',
    subtitle: 'Alerte de sécurité',
    preheader: INTRO,
    question: null,
    rows: [
      greeting(null, INTRO),
      statusCard({
        label: 'Modifié par',
        value: p.author,
        body: WARNING,
        rows: [
          ...p.changes.map((c) => ({ name: c.label, content: `${shown(c.previous)} → ${shown(c.next)}`, strong: true })),
          { name: 'Le', content: longMoment(p.changedAt) },
        ],
      }),
    ],
  });
}

export function paymentDetailsChangedText(p: PaymentDetailsChangedPayload): string {
  return [
    INTRO,
    '',
    `Par : ${p.author}`,
    `Le : ${p.changedAt.toLocaleString('fr-TN', { timeZone: 'Africa/Tunis' })}`,
    ...p.changes.map((c) => `${c.label} : ${shown(c.previous)} → ${shown(c.next)}`),
    '',
    WARNING,
  ].join('\n');
}
