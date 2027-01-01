import { Injectable, OnModuleInit } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { DataSource, MoreThan, Repository } from 'typeorm';
import { sameEmail } from '../users/find-by-email';
import { enqueue } from '../jobs/enqueue';
import { JobRegistry } from '../jobs/job-registry';
import { JobType } from '../jobs/job.types';
import { ContactDto } from './dto/contact.dto';
import { EmailService } from './email.service';
import { emailBrand } from './templates/brand';
import { ConfigService } from '@nestjs/config';
import { ShopInfoService } from '../shop-info/shop-info.service';
import { EmailEntity } from './entities/email.entity';

/** Messages du formulaire de contact : enregistrés d'abord, envoyés par la file. */
@Injectable()
export class ContactService implements OnModuleInit {
  constructor(
    @InjectRepository(EmailEntity)
    private readonly emailRepository: Repository<EmailEntity>,
    private readonly dataSource: DataSource,
    private readonly emailService: EmailService,
    private readonly jobRegistry: JobRegistry,
    private readonly configService: ConfigService,
    private readonly shopInfo: ShopInfoService,
  ) {}

  private async brand() {
    return emailBrand(this.configService, await this.shopInfo.get());
  }

  onModuleInit(): void {
    this.jobRegistry.register(JobType.CONTACT_MESSAGE, {
      run: async ({ emailId }, { id, queuedAt }) => {
        const message = await this.find(emailId);
        if (message) await this.emailService.sendContactEmail(message, queuedAt, await this.brand(), id);
      },
      describe: ({ emailId }) => this.describe('Message de contact', emailId),
      alertLabel: 'Message de contact',
    });
    this.jobRegistry.register(JobType.CONTACT_ACKNOWLEDGEMENT, {
      run: async ({ emailId }, { id, queuedAt }) => {
        const message = await this.find(emailId);
        if (message) await this.emailService.sendContactConfirmation(message, queuedAt, await this.brand(), id);
      },
      describe: ({ emailId }) => this.describe('Accusé de réception', emailId),
      alertLabel: 'Accusé de réception',
    });
  }

  async receive(dto: ContactDto): Promise<void> {
    await this.dataSource.transaction(async (manager) => {
      // Un seul accusé par jour et par adresse : le formulaire ne doit pas servir à inonder quelqu'un.
      // Le verrou empêche deux envois simultanés de ne pas se voir
      await manager.query('SELECT pg_advisory_xact_lock(hashtext($1))', [`contact:${dto.email.toLowerCase()}`]);
      const acknowledged = await manager.existsBy(EmailEntity, {
        email: sameEmail(dto.email), createdAt: MoreThan(new Date(Date.now() - 24 * 3_600_000)),
      });
      const { id } = await manager.save(EmailEntity, {
        name: dto.name,
        email: dto.email,
        phoneNumber: dto.phone ?? '',
        subject: dto.subject,
        message: dto.message,
      });
      await enqueue(manager, JobType.CONTACT_MESSAGE, { emailId: id }, `contact-message:${id}`);
      if (!acknowledged) {
        await enqueue(manager, JobType.CONTACT_ACKNOWLEDGEMENT, { emailId: id }, `contact-ack:${id}`);
      }
    });
  }

  private async find(id: string): Promise<ContactDto | null> {
    const stored = await this.emailRepository.findOne({ where: { id } });
    if (!stored) return null;
    const { name, email, phoneNumber, subject, message } = stored;
    return { name, email, phone: phoneNumber, subject, message };
  }

  private async describe(label: string, id: string): Promise<string> {
    const message = await this.find(id);
    return message ? `${label} · ${message.name} <${message.email}>` : label;
  }
}
