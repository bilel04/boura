import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { In, Repository } from 'typeorm';
import { Setting } from '../settings/entities/setting.entity';
import type { PaymentDetailsDto, UpdatePaymentDetailsDto } from './dto/payment-details.dto';

const KEYS = { beneficiary: 'payment.beneficiary', rib: 'payment.rib', iban: 'payment.iban' } as const;
const MANDATE = 'payment.mandate';

/** Où envoyer l'argent. Un champ vide retire le moyen de paiement du site. */
@Injectable()
export class PaymentDetailsService {
  constructor(
    @InjectRepository(Setting)
    private readonly settings: Repository<Setting>,
  ) {}

  async get(): Promise<PaymentDetailsDto> {
    const rows = await this.settings.find({ where: { key: In([...Object.values(KEYS), MANDATE]) } });
    const stored = new Map(rows.map((row) => [row.key, row.value.trim()]));
    return {
      beneficiary: stored.get(KEYS.beneficiary) ?? '',
      rib: stored.get(KEYS.rib) ?? '',
      iban: stored.get(KEYS.iban) ?? '',
      mandate: stored.get(MANDATE) === 'true',
    };
  }

  /** Écrit les champs présents ; `null` ou vide efface. */
  async update(dto: UpdatePaymentDetailsDto): Promise<PaymentDetailsDto> {
    for (const [field, key] of Object.entries(KEYS)) {
      const value = dto[field as keyof typeof KEYS];
      if (value === undefined) continue;
      const clean = value?.trim();
      if (!clean) await this.settings.delete({ key });
      else await this.settings.upsert({ key, value: clean }, ['key']);
    }
    if (dto.mandate !== undefined) await this.settings.upsert({ key: MANDATE, value: String(dto.mandate) }, ['key']);
    return this.get();
  }
}
