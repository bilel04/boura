import { BadRequestException, HttpException, HttpStatus, Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import * as bcrypt from 'bcryptjs';
import { DataSource, In, Repository } from 'typeorm';
import { RATE_LIMITS } from '../common/rate-limit/rate-limit';
import { RateLimiterService } from '../common/rate-limit/rate-limiter.service';
import { enqueue } from '../jobs/enqueue';
import { JobType } from '../jobs/job.types';
import { Setting } from '../settings/entities/setting.entity';
import { User } from '../users/entities/user.entity';
import { PaymentAccount, PaymentDetailsChange } from './entities/payment-details-change.entity';
import type { PaymentDetailsDto, UpdatePaymentDetailsDto } from './dto/payment-details.dto';

const KEYS = { beneficiary: 'payment.beneficiary', rib: 'payment.rib', iban: 'payment.iban' } as const;
const MANDATE = 'payment.mandate';

/** Où envoyer l'argent. Un champ vide retire le moyen de paiement du site. */
@Injectable()
export class PaymentDetailsService {
  constructor(
    @InjectRepository(Setting)
    private readonly settings: Repository<Setting>,
    private readonly dataSource: DataSource,
    private readonly limiter: RateLimiterService,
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

  /**
   * Écrit les champs présents ; `null` ou vide efface. Changer le compte demande le
   * mot de passe, laisse une trace et prévient la boutique, dans la même transaction.
   */
  async update(dto: UpdatePaymentDetailsDto, userId: string): Promise<PaymentDetailsDto> {
    // Hors transaction : bcrypt est lent et tiendrait le verrou
    const verified = dto.currentPassword ? await this.checkPassword(userId, dto.currentPassword) : false;
    await this.dataSource.transaction(async (manager) => {
      // Les lignes peuvent ne pas exister encore : un verrou nommé, pas un verrou de ligne
      await manager.query(`SELECT pg_advisory_xact_lock(hashtext('boura:payment-details'))`);
      const rows = await manager.find(Setting, { where: { key: In(Object.values(KEYS)) } });
      const stored = new Map(rows.map((row) => [row.key, row.value.trim()]));
      const previous: PaymentAccount = {};
      const next: PaymentAccount = {};
      for (const [field, key] of Object.entries(KEYS) as [keyof typeof KEYS, string][]) {
        const value = dto[field];
        if (value === undefined) continue;
        const clean = value?.trim() ?? '';
        if (clean === (stored.get(key) ?? '')) continue;
        previous[field] = stored.get(key) ?? '';
        next[field] = clean;
      }
      const changed = Object.keys(next) as (keyof typeof KEYS)[];
      if (changed.length && !verified) {
        throw new BadRequestException('Saisissez votre mot de passe pour modifier le bénéficiaire, le RIB ou l’IBAN');
      }
      for (const field of changed) {
        if (next[field]) await manager.upsert(Setting, { key: KEYS[field], value: next[field] }, ['key']);
        else await manager.delete(Setting, { key: KEYS[field] });
      }
      if (dto.mandate !== undefined) {
        await manager.upsert(Setting, { key: MANDATE, value: String(dto.mandate) }, ['key']);
      }
      if (changed.length) {
        const { id } = await manager.save(manager.create(PaymentDetailsChange, { changedBy: userId, previous, next }));
        await enqueue(manager, JobType.PAYMENT_DETAILS_CHANGED, { changeId: id }, `payment-details:${id}`);
      }
    });
    return this.get();
  }

  /** Les essais sont comptés : une session volée ne doit pas permettre de deviner le mot de passe. */
  private async checkPassword(userId: string, password: string): Promise<true> {
    const attempts = `reauth:${userId}`;
    if (this.limiter.consume(attempts, RATE_LIMITS.loginAccount)) {
      throw new HttpException('Trop d’essais. Réessayez plus tard.', HttpStatus.TOO_MANY_REQUESTS);
    }
    const user = await this.dataSource.manager.findOne(User, {
      where: { id: userId }, select: { id: true, passwordHash: true },
    });
    if (!user || !(await bcrypt.compare(password, user.passwordHash))) {
      // 400 et non 401 : la session reste valable
      throw new BadRequestException('Mot de passe incorrect');
    }
    this.limiter.refund(attempts);
    return true;
  }
}
