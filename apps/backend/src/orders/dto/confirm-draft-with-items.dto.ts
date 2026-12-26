import { Shop } from '../../common/shop';
import { ApiProperty } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import { ArrayMinSize, IsArray, IsEnum, IsNumber, IsOptional, IsString, MaxLength, Min, ValidateNested, IsBoolean } from 'class-validator';
import { PaymentMethod } from '../entities/order-payment.entity';
import { PaymentStatus } from '../enums/payment-status.enum';
import { OrderItemDto } from './create-order.dto';

export class ConfirmDraftWithItemsDto {
  /** La caisse qui encaisse ; celle de la commande à défaut. */
  @IsOptional()
  @IsEnum(Shop)
  @ApiProperty({ enum: Shop, enumName: 'Shop', required: false })
  shop?: Shop;

  @IsArray()
  @ArrayMinSize(1)
  @ValidateNested({ each: true })
  @Type(() => OrderItemDto)
  items!: OrderItemDto[];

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

  /** Accepte de dépasser la capacité du créneau. */
  @IsOptional()
  @IsBoolean()
  overbook?: boolean;
}
