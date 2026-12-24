import { IsOptional, IsString, MaxLength } from 'class-validator';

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
export class PaymentOptionsDto {
  bankTransfer!: boolean;
  moneyTransfer!: boolean;
}
