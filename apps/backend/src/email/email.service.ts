import { Injectable, Logger } from '@nestjs/common';
import * as sgMail from '@sendgrid/mail';
import { ConfigService } from '@nestjs/config';
import { ContactDto } from './dto/contact.dto';

@Injectable()
export class EmailService {
  private readonly logger = new Logger(EmailService.name);

  constructor(private configService: ConfigService) {
    const apiKey = this.configService.get<string>('SENDGRID_API_KEY');
    if (apiKey) {
      sgMail.setApiKey(apiKey);
      this.logger.log('✅ SendGrid initialized');
    } else {
      this.logger.warn('⚠️ SENDGRID_API_KEY not configured');
    }
  }

  /**
   * Envoyer email de contact (vers admin)
   */
  async sendContactEmail(dto: ContactDto): Promise<void> {
    const adminEmail = this.configService.get<string>('ADMIN_EMAIL') || 'admin@boura.tn';
    const fromEmail = this.configService.get<string>('SENDGRID_FROM_EMAIL') || 'noreply@boura.tn';
    const fromName = this.configService.get<string>('SENDGRID_FROM_NAME') || 'FleurArt';

    const msg = {
      to: adminEmail,
      from: {
        email: fromEmail,
        name: fromName,
      },
      replyTo: dto.email, // Permet de répondre directement au client
      subject: `[Contact] ${dto.subject}`,
      html: this.getContactEmailTemplate(dto),
      text: this.getContactEmailText(dto),
    };

    try {
      await sgMail.send(msg);
      this.logger.log(`✅ Contact email sent to ${adminEmail} from ${dto.name} (${dto.email})`);
    } catch (error) {
      this.logger.error('❌ Failed to send contact email:', error);
      throw new Error('Erreur lors de l\'envoi de l\'email');
    }
  }

  /**
   * Envoyer email de confirmation au client
   */
  async sendContactConfirmation(dto: ContactDto): Promise<void> {
    const fromEmail = this.configService.get<string>('SENDGRID_FROM_EMAIL') || 'noreply@boura.tn';
    const fromName = this.configService.get<string>('SENDGRID_FROM_NAME') || 'FleurArt';

    const msg = {
      to: dto.email,
      from: {
        email: fromEmail,
        name: fromName,
      },
      subject: 'Nous avons bien reçu votre message',
      html: this.getContactConfirmationTemplate(dto),
      text: this.getContactConfirmationText(dto),
    };

    try {
      await sgMail.send(msg);
      this.logger.log(`✅ Contact confirmation sent to ${dto.email}`);
    } catch (error) {
      this.logger.error('❌ Failed to send contact confirmation:', error);
      // Ne pas throw ici car l'email admin est plus important
    }
  }

  /**
   * Template HTML email admin
   */
  private getContactEmailTemplate(dto: ContactDto): string {
    return `
      <!DOCTYPE html>
      <html>
      <head>
        <meta charset="utf-8">
        <meta name="viewport" content="width=device-width, initial-scale=1.0">
        <style>
          body {
            font-family: Arial, sans-serif;
            line-height: 1.6;
            color: #333;
            margin: 0;
            padding: 0;
            background-color: #f4f4f4;
          }
          .container {
            max-width: 600px;
            margin: 20px auto;
            background: white;
            border-radius: 8px;
            overflow: hidden;
            box-shadow: 0 2px 4px rgba(0,0,0,0.1);
          }
          .header {
            background: linear-gradient(135deg, #277475 0%, #1d4f2f 100%);
            color: white;
            padding: 30px 20px;
            text-align: center;
          }
          .header h1 {
            margin: 0;
            font-size: 24px;
          }
          .content {
            padding: 30px 20px;
          }
          .info-box {
            background: #f9f9f9;
            border-left: 4px solid #277475;
            padding: 15px;
            margin: 20px 0;
          }
          .info-row {
            display: flex;
            margin: 10px 0;
          }
          .info-label {
            font-weight: bold;
            min-width: 120px;
            color: #277475;
          }
          .info-value {
            color: #555;
          }
          .message-box {
            background: #fff;
            border: 1px solid #e0e0e0;
            border-radius: 4px;
            padding: 20px;
            margin: 20px 0;
            white-space: pre-wrap;
            word-wrap: break-word;
          }
          .footer {
            background: #f9f9f9;
            padding: 20px;
            text-align: center;
            font-size: 12px;
            color: #777;
            border-top: 1px solid #e0e0e0;
          }
          .reply-button {
            display: inline-block;
            background: #277475;
            color: white;
            padding: 12px 30px;
            text-decoration: none;
            border-radius: 25px;
            margin: 20px 0;
            font-weight: bold;
          }
        </style>
      </head>
      <body>
        <div class="container">
          <div class="header">
            <h1>📧 Nouveau Message de Contact</h1>
          </div>
          
          <div class="content">
            <p>Vous avez reçu un nouveau message via le formulaire de contact du site FleurArt.</p>
            
            <div class="info-box">
              <div class="info-row">
                <span class="info-label">Nom :</span>
                <span class="info-value">${dto.name}</span>
              </div>
              <div class="info-row">
                <span class="info-label">Email :</span>
                <span class="info-value"><a href="mailto:${dto.email}">${dto.email}</a></span>
              </div>
              ${dto.phone ? `
              <div class="info-row">
                <span class="info-label">Téléphone :</span>
                <span class="info-value"><a href="tel:${dto.phone}">${dto.phone}</a></span>
              </div>
              ` : ''}
              <div class="info-row">
                <span class="info-label">Sujet :</span>
                <span class="info-value">${dto.subject}</span>
              </div>
              <div class="info-row">
                <span class="info-label">Date :</span>
                <span class="info-value">${new Date().toLocaleString('fr-TN', { timeZone: 'Africa/Tunis' })}</span>
              </div>
            </div>

            <h3 style="color: #277475; margin-top: 30px;">Message :</h3>
            <div class="message-box">
              ${dto.message}
            </div>

            <div style="text-align: center;">
              <a href="mailto:${dto.email}?subject=Re: ${encodeURIComponent(dto.subject)}" class="reply-button">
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

  /**
   * Template TEXT email admin (fallback)
   */
  private getContactEmailText(dto: ContactDto): string {
    return `
📧 NOUVEAU MESSAGE DE CONTACT

Nom: ${dto.name}
Email: ${dto.email}
${dto.phone ? `Téléphone: ${dto.phone}\n` : ''}Sujet: ${dto.subject}
Date: ${new Date().toLocaleString('fr-TN', { timeZone: 'Africa/Tunis' })}

MESSAGE:
${dto.message}

---
Pour répondre au client: ${dto.email}
    `.trim();
  }

  /**
   * Template HTML confirmation client
   */
  private getContactConfirmationTemplate(dto: ContactDto): string {
    return `
      <!DOCTYPE html>
      <html>
      <head>
        <meta charset="utf-8">
        <meta name="viewport" content="width=device-width, initial-scale=1.0">
        <style>
          body {
            font-family: Arial, sans-serif;
            line-height: 1.6;
            color: #333;
            margin: 0;
            padding: 0;
            background-color: #f4f4f4;
          }
          .container {
            max-width: 600px;
            margin: 20px auto;
            background: white;
            border-radius: 8px;
            overflow: hidden;
            box-shadow: 0 2px 4px rgba(0,0,0,0.1);
          }
          .header {
            background: linear-gradient(135deg, #277475 0%, #1d4f2f 100%);
            color: white;
            padding: 40px 20px;
            text-align: center;
          }
          .header h1 {
            margin: 0 0 10px 0;
            font-size: 28px;
          }
          .content {
            padding: 30px 20px;
          }
          .highlight-box {
            background: #f0f7f4;
            border: 2px solid #277475;
            border-radius: 8px;
            padding: 20px;
            margin: 20px 0;
          }
          .footer {
            background: #f9f9f9;
            padding: 20px;
            text-align: center;
            font-size: 12px;
            color: #777;
            border-top: 1px solid #e0e0e0;
          }
          .contact-info {
            margin: 20px 0;
            padding: 15px;
            background: #fff;
            border-left: 4px solid #d4af37;
          }
        </style>
      </head>
      <body>
        <div class="container">
          <div class="header">
            <h1>✅ Message bien reçu !</h1>
            <p style="margin: 0; opacity: 0.9;">Merci de nous avoir contactés</p>
          </div>
          
          <div class="content">
            <p>Bonjour <strong>${dto.name}</strong>,</p>
            
            <p>
              Nous avons bien reçu votre message et nous vous en remercions. 
              Notre équipe le traitera dans les plus brefs délais.
            </p>

            <div class="highlight-box">
              <h3 style="color: #277475; margin-top: 0;">Récapitulatif de votre message :</h3>
              <p><strong>Sujet :</strong> ${dto.subject}</p>
              <p style="margin: 0;"><strong>Date :</strong> ${new Date().toLocaleString('fr-TN', { timeZone: 'Africa/Tunis' })}</p>
            </div>

            <p>
              Vous recevrez une réponse de notre part sous <strong>24 à 48 heures</strong> 
              à l'adresse email : <strong>${dto.email}</strong>
            </p>

            <div class="contact-info">
              <h4 style="color: #277475; margin-top: 0;">Besoin d'une réponse urgente ?</h4>
              <p style="margin: 5px 0;">📞 Téléphone : <a href="tel:+21612345678">+216 12 345 678</a></p>
              <p style="margin: 5px 0;">📧 Email : <a href="mailto:contact@boura.tn">contact@boura.tn</a></p>
              <p style="margin: 5px 0;">🕐 Lun-Sam : 9h - 18h</p>
            </div>

            <p style="margin-top: 30px;">
              À très bientôt,<br>
              <strong>L'équipe FleurArt</strong> 🌸
            </p>
          </div>

          <div class="footer">
            <p>
              <strong>FleurArt - Fleuriste en ligne en Tunisie</strong><br>
              Avenue Habib Bourguiba, Tunis 1000<br>
              <a href="https://boura.tn">boura.tn</a>
            </p>
          </div>
        </div>
      </body>
      </html>
    `;
  }

  /**
   * Template TEXT confirmation client (fallback)
   */
  private getContactConfirmationText(dto: ContactDto): string {
    return `
✅ MESSAGE BIEN REÇU !

Bonjour ${dto.name},

Nous avons bien reçu votre message et nous vous en remercions.
Notre équipe le traitera dans les plus brefs délais.

RÉCAPITULATIF:
Sujet: ${dto.subject}
Date: ${new Date().toLocaleString('fr-TN', { timeZone: 'Africa/Tunis' })}

Vous recevrez une réponse sous 24 à 48 heures à l'adresse: ${dto.email}

BESOIN D'UNE RÉPONSE URGENTE?
Téléphone: +216 12 345 678
Email: contact@boura.tn
Horaires: Lun-Sam 9h-18h

À très bientôt,
L'équipe FleurArt 🌸

---
FleurArt - Fleuriste en ligne en Tunisie
Avenue Habib Bourguiba, Tunis 1000
boura.tn
    `.trim();
  }
}