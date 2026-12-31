import { Injectable, OnModuleInit } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { DataSource } from 'typeorm';
import { EmailService } from '../email/email.service';
import { emailBrand } from '../email/templates/brand';
import { JobRegistry } from '../jobs/job-registry';
import { JobHandler, JobPayloads, JobRun, JobType } from '../jobs/job.types';
import { ShopInfoService } from '../shop-info/shop-info.service';
import { User } from '../users/entities/user.entity';
import { PaymentDetailsChange } from './entities/payment-details-change.entity';

const LABELS = { beneficiary: 'Bénéficiaire', rib: 'RIB', iban: 'IBAN' } as const;

/** Prévient la boutique (`ADMIN_EMAIL`) qu'un compte a changé, à partir du journal. */
@Injectable()
export class PaymentDetailsAlertJob implements JobHandler<JobType.PAYMENT_DETAILS_CHANGED>, OnModuleInit {
  constructor(
    private readonly registry: JobRegistry,
    private readonly dataSource: DataSource,
    private readonly emailService: EmailService,
    private readonly configService: ConfigService,
    private readonly shopInfo: ShopInfoService,
  ) {}

  onModuleInit(): void {
    this.registry.register(JobType.PAYMENT_DETAILS_CHANGED, this);
  }

  async run({ changeId }: JobPayloads[JobType.PAYMENT_DETAILS_CHANGED], job: JobRun): Promise<void> {
    const change = await this.dataSource.manager.findOne(PaymentDetailsChange, { where: { id: changeId } });
    if (!change) return;
    const author = await this.dataSource.manager.findOne(User, {
      where: { id: change.changedBy }, select: { id: true, name: true, email: true },
    });
    await this.emailService.sendPaymentDetailsChanged(
      {
        author: author ? `${author.name} <${author.email}>` : 'Compte supprimé',
        changedAt: change.changedAt,
        // Ordre fixe : le jsonb rend les clés dans le sien, et le contenu suit la clé d'envoi
        changes: (Object.keys(LABELS) as (keyof typeof LABELS)[])
          .filter((field) => change.next[field] !== undefined)
          .map((field) => ({ label: LABELS[field], previous: change.previous[field] ?? '', next: change.next[field] ?? '' })),
      },
      emailBrand(this.configService, await this.shopInfo.get()),
      job.id,
    );
  }

  describe(): Promise<string> {
    return Promise.resolve('Alerte : coordonnées de paiement modifiées');
  }
}
