import { esc } from './esc';

const tunisTime = (date: Date) =>
  date.toLocaleTimeString('fr-TN', { timeZone: 'Africa/Tunis', hour: '2-digit', minute: '2-digit' });

export function dataExportHtml(exportUrl: string, expiresAt: Date): string {
  return `
    <!DOCTYPE html>
    <html>
    <head>
      <meta charset="utf-8">
      <meta name="viewport" content="width=device-width, initial-scale=1.0">
      <style>
        body { font-family: Arial, sans-serif; line-height: 1.6; color: #333; margin: 0; padding: 0; background-color: #f4f4f4; }
        .container { max-width: 600px; margin: 20px auto; background: white; border-radius: 8px; overflow: hidden; box-shadow: 0 2px 4px rgba(0,0,0,0.1); }
        .header { background: linear-gradient(135deg, #277475 0%, #1d4f2f 100%); color: white; padding: 40px 20px; text-align: center; }
        .header h1 { margin: 0 0 10px 0; font-size: 28px; }
        .content { padding: 30px 20px; }
        .button { display: inline-block; background: #277475; color: white !important; text-decoration: none; padding: 14px 28px; border-radius: 8px; font-weight: bold; }
        .footer { background: #f9f9f9; padding: 20px; text-align: center; font-size: 12px; color: #777; border-top: 1px solid #e0e0e0; }
      </style>
    </head>
    <body>
      <div class="container">
        <div class="header">
          <h1>Vos données personnelles</h1>
          <p style="margin: 0; opacity: 0.9;">Demande d'export</p>
        </div>
        <div class="content">
          <p>Bonjour,</p>
          <p>
            Vous avez demandé une copie des données associées à cette adresse e-mail.
            Cliquez sur le bouton ci-dessous pour la télécharger.
          </p>
          <p style="text-align: center; margin: 30px 0;">
            <a class="button" href="${esc(exportUrl)}">Télécharger mes données</a>
          </p>
          <p>Ce lien est valable jusqu'à <strong>${tunisTime(expiresAt)}</strong> (heure de Tunis).</p>
          <p>
            Si vous n'êtes pas à l'origine de cette demande, ignorez cet e-mail :
            aucune donnée ne sera communiquée.
          </p>
          <p style="margin-top: 30px;">
            À très bientôt,<br>
            <strong>L'équipe Boura</strong>
          </p>
        </div>
        <div class="footer">
          <p>
            <strong>Boura - Fleuriste à Djerba Tunisie</strong><br>
            <a href="https://boura.tn">boura.tn</a>
          </p>
        </div>
      </div>
    </body>
    </html>
  `;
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
