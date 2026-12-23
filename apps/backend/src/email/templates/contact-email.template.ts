import { ContactDto } from '../dto/contact.dto';
import { esc } from './esc';

export function contactEmailHtml(dto: ContactDto, receivedAt: Date): string {
  return `
    <!DOCTYPE html>
    <html>
    <head>
      <meta charset="utf-8">
      <meta name="viewport" content="width=device-width, initial-scale=1.0">
      <style>
        body { font-family: Arial, sans-serif; line-height: 1.6; color: #333; margin: 0; padding: 0; background-color: #f4f4f4; }
        .container { max-width: 600px; margin: 20px auto; background: white; border-radius: 8px; overflow: hidden; box-shadow: 0 2px 4px rgba(0,0,0,0.1); }
        .header { background: linear-gradient(135deg, #277475 0%, #1d4f2f 100%); color: white; padding: 30px 20px; text-align: center; }
        .header h1 { margin: 0; font-size: 24px; }
        .content { padding: 30px 20px; }
        .info-box { background: #f9f9f9; border-left: 4px solid #277475; padding: 15px; margin: 20px 0; }
        .info-label { font-weight: bold; color: #277475; }
        .message-box { background: #fff; border: 1px solid #e0e0e0; border-radius: 4px; padding: 20px; margin: 20px 0; white-space: pre-wrap; word-wrap: break-word; }
        .footer { background: #f9f9f9; padding: 20px; text-align: center; font-size: 12px; color: #777; border-top: 1px solid #e0e0e0; }
        .reply-button { display: inline-block; background: #277475; color: white; padding: 12px 30px; text-decoration: none; border-radius: 25px; margin: 20px 0; font-weight: bold; }
      </style>
    </head>
    <body>
      <div class="container">
        <div class="header">
          <h1>Nouveau Message de Contact</h1>
        </div>
        <div class="content">
          <p>Vous avez reçu un nouveau message via le formulaire de contact du site Boura.</p>
          <div class="info-box">
            <table style="width: 100%; border-collapse: collapse;">
              <tr><td style="padding: 6px 0;"><span class="info-label">Nom :</span></td><td>${esc(dto.name)}</td></tr>
              <tr><td style="padding: 6px 0;"><span class="info-label">Email :</span></td><td><a href="mailto:${esc(dto.email)}">${esc(dto.email)}</a></td></tr>
              ${dto.phone ? `<tr><td style="padding: 6px 0;"><span class="info-label">Téléphone :</span></td><td><a href="tel:${esc(dto.phone)}">${esc(dto.phone)}</a></td></tr>` : ''}
              <tr><td style="padding: 6px 0;"><span class="info-label">Sujet :</span></td><td>${esc(dto.subject)}</td></tr>
              <tr><td style="padding: 6px 0;"><span class="info-label">Date :</span></td><td>${receivedAt.toLocaleString('fr-TN', { timeZone: 'Africa/Tunis' })}</td></tr>
            </table>
          </div>
          <h3 style="color: #277475; margin-top: 30px;">Message :</h3>
          <div class="message-box">${esc(dto.message)}</div>
          <div style="text-align: center;">
            <a href="mailto:${esc(dto.email)}?subject=Re: ${encodeURIComponent(dto.subject)}" class="reply-button">
              Répondre au client
            </a>
          </div>
        </div>
        <div class="footer">
          <p>
            Cet email a été envoyé automatiquement depuis le formulaire de contact de <strong>boura.tn</strong><br>
            Ne pas répondre à cet email. Pour répondre au client, utilisez le bouton ci-dessus.
          </p>
        </div>
      </div>
    </body>
    </html>
  `;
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
