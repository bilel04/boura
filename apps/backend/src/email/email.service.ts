import { createHash } from 'node:crypto';
import { Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { Resend } from 'resend';
import { ContactDto } from './dto/contact.dto';
import { contactEmailHtml, contactEmailText } from './templates/contact-email.template';
import { contactConfirmationHtml, contactConfirmationText } from './templates/contact-confirmation.template';
import { OrderConfirmationPayload, orderConfirmationHtml, orderConfirmationText } from './templates/order-confirmation.template';
import { dataExportHtml, dataExportText } from './templates/data-export.template';
import { PAYMENT_SUBJECTS, PaymentRequestPayload, paymentRequestHtml, paymentRequestText } from './templates/payment-request.template';
import { OrderMessagePayload, orderMessageHtml, orderMessageText } from './templates/order-message.template';
import {
  OrderReceivedPayload, orderReceivedHtml, orderReceivedSubject, orderReceivedText,
} from './templates/order-received.template';
import { NEW_MEMBER_TEMPLATE, NewMember, newMemberVariables } from './templates/new-member';
import {
  PaymentDetailsChangedPayload, paymentDetailsChangedHtml, paymentDetailsChangedText,
} from './templates/payment-details-changed.template';
import { primaryOrigin } from '../common/origins';
import type { Brand } from './templates/brand';

/** Un envoi direct fait attendre l'écran, qui abandonne à 10 s : il doit répondre avant. */
export const DIRECT_SEND_TIMEOUT_MS = 5_000;

@Injectable()
export class EmailService {
  private readonly logger = new Logger(EmailService.name);
  private readonly resend: Resend;
  private readonly fromEmail: string;
  private readonly fromName: string;

  constructor(private readonly configService: ConfigService) {
    const apiKey = this.configService.get<string>('RESEND_API_KEY');
    this.resend = new Resend(apiKey ?? 'missing_key');
    this.fromEmail = this.configService.get<string>('RESEND_FROM_EMAIL') ?? '';
    this.fromName = this.configService.get<string>('RESEND_FROM_NAME') ?? 'Boura Fleuriste';

    if (apiKey) {
      this.logger.log('✅ Resend initialized');
    } else {
      this.logger.warn('⚠️ RESEND_API_KEY not configured — email sending will fail');
    }
  }

  /**
   * Lève en cas d'échec : la file de tâches rejoue. La clé empêche un second envoi
   * du même e-mail ; elle suit son contenu, Resend refusant qu'une clé en change.
   */
  private async deliver(email: Parameters<Resend['emails']['send']>[0], jobId: string): Promise<void> {
    const content = createHash('sha256').update(JSON.stringify(email)).digest('hex').slice(0, 32);
    // Resend signale un refus (clé invalide, domaine non vérifié) dans sa réponse, sans lever
    const response = await this.resend.emails.send(email, { idempotencyKey: `${jobId}/${content}` });
    if (response?.error) {
      const error = new Error(`${response.error.name}: ${response.error.message}`);
      error.name = response.error.name;
      throw error;
    }
  }

  /**
   * Envoi direct, hors de la file : le mot de passe ne doit pas être enregistré.
   * Le message d'une erreur peut le contenir ; seul `error.name` va au journal.
   */
  async sendNewMember(user: NewMember, password: string): Promise<void> {
    const loginUrl = `${primaryOrigin(this.configService.get<string>('FRONTEND_ADMIN_URL'))}/login`;
    let timer: NodeJS.Timeout | undefined;
    const timeout = new Promise<never>((_, reject) => {
      timer = setTimeout(() => {
        const error = new Error('Délai dépassé');
        error.name = 'timeout';
        reject(error);
      }, DIRECT_SEND_TIMEOUT_MS);
    });
    try {
      await Promise.race([
        this.deliver({
          from: `${this.fromName} <${this.fromEmail}>`,
          to: user.email,
          template: { id: NEW_MEMBER_TEMPLATE, variables: newMemberVariables(user, password, loginUrl) },
        }, `new-member/${user.id}`),
        timeout,
      ]);
    } finally {
      clearTimeout(timer);
    }
    this.logger.log(`✅ Access email sent for account ${user.id}`);
  }

  async sendOrderReceived(payload: OrderReceivedPayload, jobId: string): Promise<void> {
    await this.deliver({
      from: `${this.fromName} <${this.fromEmail}>`,
      to: payload.customerEmail,
      subject: orderReceivedSubject(payload),
      html: orderReceivedHtml(payload),
      text: orderReceivedText(payload),
    }, jobId);
    this.logger.log(`✅ Order received email sent for ${payload.orderNumber}`);
  }

  async sendContactEmail(dto: ContactDto, receivedAt: Date, brand: Brand, jobId: string): Promise<void> {
    const adminEmail = this.configService.get<string>('ADMIN_EMAIL');
    await this.deliver({
      from: `${this.fromName} <${this.fromEmail}>`,
      to: adminEmail ?? '',
      replyTo: dto.email,
      subject: `[Contact] ${dto.subject}`,
      html: contactEmailHtml(dto, receivedAt, brand),
      text: contactEmailText(dto, receivedAt),
    }, jobId);
    this.logger.log(`✅ Contact email sent to ${adminEmail} from ${dto.name} (${dto.email})`);
  }

  async sendPaymentDetailsChanged(payload: PaymentDetailsChangedPayload, brand: Brand, jobId: string): Promise<void> {
    await this.deliver({
      from: `${this.fromName} <${this.fromEmail}>`,
      to: this.configService.get<string>('ADMIN_EMAIL') ?? '',
      subject: '[Sécurité] Coordonnées de paiement modifiées',
      html: paymentDetailsChangedHtml(payload, brand),
      text: paymentDetailsChangedText(payload),
    }, jobId);
    this.logger.log('✅ Payment details alert sent');
  }

  async sendOrderConfirmation(payload: OrderConfirmationPayload, jobId: string): Promise<void> {
    await this.deliver({
      from: `${this.fromName} <${this.fromEmail}>`,
      to: payload.customerEmail,
      subject: `Confirmation de commande ${payload.orderNumber}`,
      html: orderConfirmationHtml(payload),
      text: orderConfirmationText(payload),
    }, jobId);
    this.logger.log(`✅ Order confirmation sent to ${payload.customerEmail} for ${payload.orderNumber}`);
  }

  async sendPaymentRequest(payload: PaymentRequestPayload, jobId: string): Promise<void> {
    await this.deliver({
      from: `${this.fromName} <${this.fromEmail}>`,
      to: payload.customerEmail,
      subject: `${PAYMENT_SUBJECTS[payload.kind]} ${payload.orderNumber}`,
      html: paymentRequestHtml(payload),
      text: paymentRequestText(payload),
    }, jobId);
    this.logger.log(`✅ Payment request (${payload.kind}) sent for ${payload.orderNumber}`);
  }

  async sendOrderMessage(payload: OrderMessagePayload, jobId: string): Promise<void> {
    await this.deliver({
      from: `${this.fromName} <${this.fromEmail}>`,
      to: payload.customerEmail,
      subject: `${payload.title} ${payload.orderNumber}`,
      html: orderMessageHtml(payload),
      text: orderMessageText(payload),
    }, jobId);
    this.logger.log(`✅ Order message « ${payload.title} » sent for ${payload.orderNumber}`);
  }

  async sendContactConfirmation(dto: ContactDto, receivedAt: Date, brand: Brand, jobId: string): Promise<void> {
    await this.deliver({
      from: `${this.fromName} <${this.fromEmail}>`,
      to: dto.email,
      subject: 'Nous avons bien reçu votre message',
      html: contactConfirmationHtml(dto, receivedAt, brand),
      text: contactConfirmationText(dto, receivedAt, brand),
    }, jobId);
    this.logger.log(`✅ Contact confirmation sent to ${dto.email}`);
  }

  async sendDataExportLink(email: string, exportUrl: string, expiresAt: Date, issuedAt: Date, brand: Brand, jobId: string): Promise<void> {
    await this.deliver({
      from: `${this.fromName} <${this.fromEmail}>`,
      to: email,
      subject: 'Téléchargez vos données personnelles',
      html: dataExportHtml(exportUrl, expiresAt, issuedAt, brand),
      text: dataExportText(exportUrl, expiresAt, issuedAt),
    }, jobId);
    this.logger.log(`✅ Data export link sent to ${email}`);
  }
}
