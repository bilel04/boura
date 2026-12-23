import { Injectable, Logger, ServiceUnavailableException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { Resend } from 'resend';
import { ContactDto } from './dto/contact.dto';
import { EmailEntity } from './entities/email.entity';
import { contactEmailHtml, contactEmailText } from './templates/contact-email.template';
import { contactConfirmationHtml, contactConfirmationText } from './templates/contact-confirmation.template';
import { orderConfirmationHtml, orderConfirmationText } from './templates/order-confirmation.template';
import { dataExportHtml, dataExportText } from './templates/data-export.template';
import { DeliveryType } from 'src/orders/entities/order.entity';

export interface OrderConfirmationPayload {
  customerEmail: string;
  customerName: string;
  orderNumber: string;
  items: { bouquetName: string; quantity: number; unitPrice: number; subtotal: number }[];
  totalAmount: number;
  deliveryPrice: number;
  finalAmount: number;
  deliveryType: DeliveryType;
  deliveryAddress?: string;
  deliveryDate: Date;
  deliveryTime?: string;
  secureUrl: string;
}

@Injectable()
export class EmailService {
  private readonly logger = new Logger(EmailService.name);
  private readonly resend: Resend;
  private readonly fromEmail: string;
  private readonly fromName: string;

  constructor(
    private readonly configService: ConfigService,
    @InjectRepository(EmailEntity)
    private readonly emailRepository: Repository<EmailEntity>,
  ) {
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

  // Resend signale un refus (clé invalide, domaine non vérifié) dans sa réponse, sans lever
  private async deliver(email: Parameters<Resend['emails']['send']>[0]): Promise<void> {
    const response = await this.resend.emails.send(email);
    if (response?.error) {
      throw new Error(`${response.error.name}: ${response.error.message}`);
    }
  }

  async sendContactEmail(dto: ContactDto): Promise<void> {
    const adminEmail = this.configService.get<string>('ADMIN_EMAIL');

    await this.emailRepository.save({
      name: dto.name,
      email: dto.email,
      phoneNumber: dto.phone ?? '',
      subject: dto.subject,
      message: dto.message,
    });

    try {
      await this.deliver({
        from: `${this.fromName} <${this.fromEmail}>`,
        to: adminEmail ?? '',
        replyTo: dto.email,
        subject: `[Contact] ${dto.subject}`,
        html: contactEmailHtml(dto),
        text: contactEmailText(dto),
      });
    } catch (error) {
      // Le message est déjà en base ; le visiteur doit savoir qu'il n'est pas parti
      this.logger.error('❌ Failed to send contact email:', error);
      throw new ServiceUnavailableException("Votre message n'a pas pu être envoyé");
    }

    this.logger.log(`✅ Contact email sent to ${adminEmail} from ${dto.name} (${dto.email})`);
  }

  async sendOrderConfirmation(payload: OrderConfirmationPayload): Promise<void> {
    try {
      await this.deliver({
        from: `${this.fromName} <${this.fromEmail}>`,
        to: payload.customerEmail,
        subject: `Confirmation de commande ${payload.orderNumber}`,
        html: orderConfirmationHtml(payload),
        text: orderConfirmationText(payload),
      });
      this.logger.log(`✅ Order confirmation sent to ${payload.customerEmail} for ${payload.orderNumber}`);
    } catch (error) {
      this.logger.error(`❌ Failed to send order confirmation for ${payload.orderNumber}:`, error);
    }
  }

  async sendContactConfirmation(dto: ContactDto): Promise<void> {
    try {
      await this.deliver({
        from: `${this.fromName} <${this.fromEmail}>`,
        to: dto.email,
        subject: 'Nous avons bien reçu votre message',
        html: contactConfirmationHtml(dto),
        text: contactConfirmationText(dto),
      });

      this.logger.log(`✅ Contact confirmation sent to ${dto.email}`);
    } catch (error) {
      this.logger.error('❌ Failed to send contact confirmation:', error);
    }
  }

  async sendDataExportLink(email: string, exportUrl: string, validityMinutes: number): Promise<void> {
    try {
      await this.deliver({
        from: `${this.fromName} <${this.fromEmail}>`,
        to: email,
        subject: 'Téléchargez vos données personnelles',
        html: dataExportHtml(exportUrl, validityMinutes),
        text: dataExportText(exportUrl, validityMinutes),
      });
      this.logger.log(`✅ Data export link sent to ${email}`);
    } catch (error) {
      this.logger.error('❌ Failed to send data export link:', error);
    }
  }
}
