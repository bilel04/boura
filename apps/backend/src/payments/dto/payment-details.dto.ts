import { DATE_PATTERN } from '../../slots/dto/slot.dto';
import { IsOptional, IsString, MaxLength, IsUUID, Matches } from 'class-validator';

export class PaymentDetailsDto {
  beneficiary!: string;
  rib!: string;
}

export class UpdatePaymentDetailsDto {
  @IsOptional()
  @IsString()
  @MaxLength(100)
  beneficiary?: string | null;

  @IsOptional()
  @IsString()
  @MaxLength(60)
  rib?: string | null;
}

/** Ce que le site peut proposer en plus des espèces et du paiement en boutique. */
export class PaymentOptionsQueryDto {
  @IsOptional()
  @Matches(DATE_PATTERN, { message: 'Date attendue au format AAAA-MM-JJ' })
  date?: string;

  @IsOptional()
  @IsUUID()
  slotId?: string;
}

export class PaymentOptionsDto {
  bankTransfer!: boolean;
  moneyTransfer!: boolean;

  /** Délai pour payer d'avance, en heures. */
  paymentHours!: number;

  /** Seulement avec une date et un créneau. */
  dueAt?: Date | null;
}
