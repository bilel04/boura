import {
  IsEnum,
  IsIn,
  IsNumber,
  IsOptional,
  IsString,
  Min,
} from 'class-validator';
import { PaymentMethod } from 'src/orders/entities/order-payment.entity';
import { PaymentStatus } from 'src/orders/enums/payment-status.enum';

export class CreateOrderPaymentDto {
  @IsNumber({ maxDecimalPlaces: 2 })
  @Min(0.01, { message: 'Le montant doit être supérieur à 0' })
  amount!: number;

  @IsNumber({ maxDecimalPlaces: 2 })
  @Min(0)
  @IsOptional()
  discountAmount?: number;

  @IsEnum(PaymentMethod)
  paymentMethod!: PaymentMethod;

  @IsIn(['PAID', 'PARTIAL'], {
    message: 'Le statut doit être PAID ou PARTIAL',
  })
  paymentStatus!: PaymentStatus;

  @IsString()
  @IsOptional()
  notes?: string;
}

export class CreateDepositDto {
  @IsNumber({ maxDecimalPlaces: 2 })
  @Min(0.01, { message: "Le montant de l'acompte doit être supérieur à 0" })
  amount!: number;

  @IsOptional()
  @IsEnum(PaymentMethod)
  paymentMethod?: PaymentMethod;

  @IsString()
  @IsOptional()
  notes?: string;
}
