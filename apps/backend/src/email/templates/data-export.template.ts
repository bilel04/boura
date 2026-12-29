import { button, greeting } from './blocks';
import type { Brand } from './brand';
import { layout } from './layout';

const tunisTime = (date: Date) =>
  date.toLocaleTimeString('fr-TN', { timeZone: 'Africa/Tunis', hour: '2-digit', minute: '2-digit' });

export function dataExportHtml(exportUrl: string, expiresAt: Date, brand: Brand): string {
  return layout({
    ...brand,
    title: 'Vos données personnelles',
    preheader: 'Votre lien de téléchargement.',
    question: 'Une question ?',
    rows: [
      greeting(
        null,
        'Vous avez demandé une copie des données associées à cette adresse e-mail. Le bouton ci-dessous permet de la télécharger.',
        `Ce lien est valable jusqu’à <strong>${tunisTime(expiresAt)}</strong> (heure de Tunis).`,
        'Si vous n’êtes pas à l’origine de cette demande, ignorez cet e-mail : aucune donnée ne sera communiquée.',
      ),
      button(exportUrl, 'Télécharger mes données'),
    ],
  });
}
export function dataExportText(exportUrl: string, expiresAt: Date): string {
  return `
VOS DONNEES PERSONNELLES

Bonjour,

Vous avez demandé une copie des données associées à cette adresse e-mail.
Ouvrez le lien ci-dessous pour la télécharger (valable jusqu'à ${tunisTime(expiresAt)}, heure de Tunis) :

${exportUrl}

Si vous n'êtes pas à l'origine de cette demande, ignorez cet e-mail :
aucune donnée ne sera communiquée.

À très bientôt,
L'équipe Boura

---
Boura - Fleuriste à Djerba Tunisie
boura.tn
  `.trim();
}
