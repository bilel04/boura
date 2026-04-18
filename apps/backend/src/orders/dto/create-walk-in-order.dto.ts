import { IsNumber, Min, IsEnum, IsOptional, IsString } from 'class-validator';
import { PaymentMethod, PaymentType } from '../entities/order-payment.entity';
import { CreateDraftOrderDto } from './create-draft.dto';
import { PaymentStatus } from '../entities/order.entity';

export class CreateWalkInOrderDto extends CreateDraftOrderDto {
  @IsNumber()
  @Min(0)
  paymentAmount!: number;

  @IsEnum(PaymentType)
  paymentType!: PaymentType;

  @IsEnum(PaymentStatus)
  paymentStatus!: PaymentStatus;

  @IsNumber()
  @Min(0)
  @IsOptional()
  discountAmount?: number;

  @IsString()
  @IsOptional()
  paymentNotes?: string;
}
