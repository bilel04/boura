import { ApiProperty } from '@nestjs/swagger';
import { Transform } from 'class-transformer';
import { IsEnum, IsNumber, IsOptional, IsString, IsUUID, MaxLength, Min } from 'class-validator';
import { Shop } from '../../common/shop';

export class CreateHandoverDto {
  @IsUUID()
  courierId!: string;

  /** La caisse qui reçoit l'argent. */
  @IsEnum(Shop, { message: 'Boutique inconnue' })
  @ApiProperty({ enum: Shop, enumName: 'Shop' })
  shop!: Shop;

  /** Le total affiché au moment de compter : s'il a changé, la remise est refusée. */
  @IsNumber({ maxDecimalPlaces: 2 })
  @Min(0)
  expectedAmount!: number;

  @IsNumber({ maxDecimalPlaces: 2 }, { message: 'Montant compté invalide' })
  @Min(0, { message: 'Montant compté invalide' })
  countedAmount!: number;

  @IsOptional()
  @Transform(({ value }: { value: unknown }) => (typeof value === 'string' ? value.trim() : value))
  @IsString()
  @MaxLength(300)
  note?: string;

  /** Un double clic n'enregistre qu'une remise. */
  @IsUUID()
  requestId!: string;
}

export class HandoverDto {
  id!: string;
  courierId!: string;
  courierName!: string;

  @ApiProperty({ enum: Shop, enumName: 'Shop' })
  shop!: Shop;

  expectedAmount!: number;
  countedAmount!: number;
  /** Compté moins attendu. */
  gap!: number;
  note!: string | null;
  receivedByName!: string;
  receivedAt!: Date;
}

export class HeldPaymentDto {
  id!: string;
  orderId!: string;
  orderNumber!: string;
  amount!: number;
  paidAt!: Date;
}

/** Ce qu'un livreur détient. */
export class CourierCashDto {
  courierId!: string;
  courierName!: string;
  total!: number;
  payments!: HeldPaymentDto[];
}
