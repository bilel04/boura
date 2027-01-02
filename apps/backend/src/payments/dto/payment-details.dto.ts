import { DATE_PATTERN } from '../../slots/dto/slot.dto';
import { IsBoolean, IsOptional, IsString, MaxLength, IsUUID, Matches } from 'class-validator';

export class PaymentDetailsDto {
  beneficiary!: string;
  rib!: string;
  /** Facultatif : pour un virement depuis l'étranger. */
  iban!: string;

  /** Proposer le mandat : à activer seulement avec l'accord des agences. */
  mandate!: boolean;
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

  @IsOptional()
  @IsString()
  @MaxLength(60)
  iban?: string | null;

  @IsOptional()
  @IsBoolean()
  mandate?: boolean;

  /** Exigé dès que le bénéficiaire, le RIB ou l'IBAN change : une session ouverte ne suffit pas. */
  @IsOptional()
  @IsString()
  @MaxLength(1024)
  currentPassword?: string;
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
