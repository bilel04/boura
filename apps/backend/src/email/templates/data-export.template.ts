import { button, greeting, note, statusCard } from './blocks';
import type { Brand } from './brand';
import { longDay } from './format';
import { layout } from './layout';

const INTRO = 'Vous avez demandé une copie des données associées à cette adresse e-mail.';
const NOT_YOU = 'Vous n’êtes pas à l’origine de cette demande ? Ignorez cet e-mail : aucune donnée ne sera communiquée.';

const tunisDay = (date: Date) => date.toLocaleDateString('en-CA', { timeZone: 'Africa/Tunis' });

/** « 16 h 44 » et son jour : « Aujourd’hui » tant que le lien expire le jour où il part. */
function validity(expiresAt: Date, issuedAt: Date) {
  const [hours, minutes] = expiresAt
    .toLocaleTimeString('fr-FR', { timeZone: 'Africa/Tunis', hour: '2-digit', minute: '2-digit', hourCycle: 'h23' })
    .split(':');
  const day = tunisDay(expiresAt);
  return { time: `${Number(hours)} h ${minutes}`, day: day === tunisDay(issuedAt) ? 'Aujourd’hui' : longDay(day) };
}

export function dataExportHtml(exportUrl: string, expiresAt: Date, issuedAt: Date, brand: Brand): string {
  const { time, day } = validity(expiresAt, issuedAt);
  return layout({
    ...brand,
    title: 'Vos données personnelles',
    preheader: 'Votre lien de téléchargement.',
    question: 'Une question ?',
    rows: [
      greeting(null, INTRO),
      statusCard({ label: 'Lien valable jusqu’à', value: time, sub: `${day}, heure de Tunis` }),
      button(exportUrl, 'Télécharger mes données'),
      note(NOT_YOU),
    ],
  });
}
export function dataExportText(exportUrl: string, expiresAt: Date, issuedAt: Date): string {
  const { time, day } = validity(expiresAt, issuedAt);
  return `
VOS DONNEES PERSONNELLES

Bonjour,

${INTRO}
Ouvrez le lien ci-dessous pour la télécharger (valable jusqu’à ${time}, ${day.toLowerCase()}, heure de Tunis) :

${exportUrl}

${NOT_YOU}

À très bientôt,
L'équipe Boura

---
Boura - Fleuriste à Djerba Tunisie
boura.tn
  `.trim();
}
