import { Shop } from '../../common/shop';
import { ApiProperty } from '@nestjs/swagger';
import { Transform } from 'class-transformer';
import { IsEnum, IsNotEmpty, IsNumber, IsOptional, IsString, Matches, Max, MaxLength, Min } from 'class-validator';
import { PaymentChoice } from '../../orders/entities/order.entity';
import { TransferService, TransferStatus } from '../entities/money-transfer.entity';

const trimmed = () => Transform(({ value }: { value: unknown }) => (typeof value === 'string' ? value.trim() : value));

export class DeclareTransferDto {
  @IsString()
  @MaxLength(128)
  token!: string;

  @IsEnum(TransferService, { message: 'Service inconnu' })
  service!: TransferService;

  @trimmed()
  @Matches(/^[A-Za-z0-9][A-Za-z0-9 -]{5,39}$/, { message: 'Référence : 6 à 40 lettres ou chiffres' })
  reference!: string;

  @trimmed()
  @IsString()
  @IsNotEmpty({ message: 'Indiquez le nom de l’expéditeur' })
  @MaxLength(100)
  senderName!: string;

  @IsOptional()
  @trimmed()
  @IsString()
  @MaxLength(60)
  country?: string;
}

export class CollectTransferDto {
  /** La caisse où entre l'argent retiré. */
  @IsOptional()
  @IsEnum(Shop)
  @ApiProperty({ enum: Shop, enumName: 'Shop', required: false })
  shop?: Shop;

  /** Montant en dinars remis par l'agence. */
  @IsNumber({ maxDecimalPlaces: 2 })
  @Min(0.01)
  @Max(1_000_000)
  amount!: number;
}

export class RejectTransferDto {
  @trimmed()
  @IsString()
  @IsNotEmpty({ message: 'Indiquez le motif' })
  @MaxLength(300)
  reason!: string;
}

export class TransferDto {
  id!: string;

  @ApiProperty({ enum: TransferService, enumName: 'TransferService' })
  service!: TransferService;

  reference?: string | null;
  senderName?: string | null;
  country?: string | null;

  @ApiProperty({ enum: TransferStatus, enumName: 'TransferStatus' })
  status!: TransferStatus;

  rejectionReason?: string | null;
  createdAt!: Date;
  handledAt?: Date | null;
}

/** Ce que la page de suivi affiche : jamais la référence. */
export class OrderPaymentInfoDto {
  @ApiProperty({ enum: PaymentChoice, enumName: 'PaymentChoice' })
  choice!: PaymentChoice;

  awaiting!: boolean;
  dueAt?: Date | null;
  amountDue!: number;
  beneficiary?: string;
  rib?: string;
  iban?: string;

  @ApiProperty({ enum: TransferStatus, enumName: 'TransferStatus', required: false })
  transferStatus?: TransferStatus;
}
