import { IsEnum, IsNumber, IsOptional, IsString, Min } from 'class-validator';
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

  @IsString()
  @IsOptional()
  paymentNotes?: string;
}
