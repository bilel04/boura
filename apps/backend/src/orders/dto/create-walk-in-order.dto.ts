import { IsEnum, IsNumber, IsOptional, IsString, Min } from 'class-validator';
import { CreateDraftOrderDto } from './create-draft.dto';
import { PaymentStatus } from '../enums/payment-status.enum';

export class CreateWalkInOrderDto extends CreateDraftOrderDto {
  @IsNumber()
  @Min(0)
  paymentAmount!: number;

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
