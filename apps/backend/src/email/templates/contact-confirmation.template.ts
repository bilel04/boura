import { ContactDto } from '../dto/contact.dto';
import { esc } from './esc';

export function contactConfirmationHtml(dto: ContactDto, receivedAt: Date): string {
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
        .highlight-box { background: #f0f7f4; border: 2px solid #277475; border-radius: 8px; padding: 20px; margin: 20px 0; }
        .footer { background: #f9f9f9; padding: 20px; text-align: center; font-size: 12px; color: #777; border-top: 1px solid #e0e0e0; }
        .contact-info { margin: 20px 0; padding: 15px; background: #fff; border-left: 4px solid #d4af37; }
      </style>
    </head>
    <body>
      <div class="container">
        <div class="header">
          <h1>Message bien reçu !</h1>
          <p style="margin: 0; opacity: 0.9;">Merci de nous avoir contactés</p>
        </div>
        <div class="content">
          <p>Bonjour <strong>${esc(dto.name)}</strong>,</p>
          <p>
            Nous avons bien reçu votre message et nous vous en remercions.
            Notre équipe le traitera dans les plus brefs délais.
          </p>
          <div class="highlight-box">
            <h3 style="color: #277475; margin-top: 0;">Récapitulatif de votre message :</h3>
            <p><strong>Sujet :</strong> ${esc(dto.subject)}</p>
            <p style="margin: 0;"><strong>Date :</strong> ${receivedAt.toLocaleString('fr-TN', { timeZone: 'Africa/Tunis' })}</p>
          </div>
          <p>
            Vous recevrez une réponse de notre part sous <strong>24 à 48 heures</strong>
            à l'adresse email : <strong>${esc(dto.email)}</strong>
          </p>
          <div class="contact-info">
            <h4 style="color: #277475; margin-top: 0;">Besoin d'une réponse urgente ?</h4>
            <p style="margin: 5px 0;">Téléphone : <a href="tel:+21627273760">+216 27 273 760</a></p>
            <p style="margin: 5px 0;">Email : <a href="mailto:contact@boura.tn">contact@boura.tn</a></p>
            <p style="margin: 5px 0;">Lun-Sam : 9h - 18h</p>
          </div>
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

export function contactConfirmationText(dto: ContactDto, receivedAt: Date): string {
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
Téléphone: +216 27 273 760
Email: contact@boura.tn
Horaires: Lun-Sam 9h-18h

À très bientôt,
L'équipe Boura

---
Boura - Fleuriste à Djerba Tunisie
boura.tn
  `.trim();
}
