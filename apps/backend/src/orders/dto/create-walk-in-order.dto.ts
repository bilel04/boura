import { ApiProperty } from '@nestjs/swagger';
import { Shop } from '../../common/shop';
import { IsEnum, IsNumber, IsOptional, IsString, MaxLength, Min } from 'class-validator';
import { PaymentMethod } from '../entities/order-payment.entity';
import { CreateDraftOrderDto } from './create-draft.dto';
import { PaymentStatus } from '../enums/payment-status.enum';

export class CreateWalkInOrderDto extends CreateDraftOrderDto {
  @IsNumber({ maxDecimalPlaces: 2 })
  @Min(0)
  paymentAmount!: number;

  @IsEnum(PaymentStatus)
  paymentStatus!: PaymentStatus;

  @IsOptional()
  @IsEnum(PaymentMethod)
  paymentMethod?: PaymentMethod;

  @IsNumber({ maxDecimalPlaces: 2 })
  @Min(0)
  @IsOptional()
  discountAmount?: number;

  /** Pourquoi cette remise ; lu dans la fiche. */
  @IsOptional()
  @IsString()
  @MaxLength(500)
  discountNotes?: string;

  @IsString()
  @IsOptional()
  paymentNotes?: string;

  /** La caisse qui encaisse : la boutique qui vend, pas forcément celle qui prépare. */
  @IsOptional()
  @IsEnum(Shop)
  @ApiProperty({ enum: Shop, enumName: 'Shop', required: false })
  cashShop?: Shop;
}
