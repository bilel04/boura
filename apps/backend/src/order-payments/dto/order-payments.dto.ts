import {
  IsEnum,
  IsIn,
  IsNotEmpty,
  IsNumber,
  IsOptional,
  IsString,
  IsUUID,
  Min,
} from 'class-validator';
import {
  PaymentMethod,
  PaymentType,
} from 'src/orders/entities/order-payment.entity';
import { PaymentStatus } from 'src/orders/entities/order.entity';

export class CreateOrderPaymentDto {
  @IsNumber()
  @Min(0.01, { message: 'Le montant doit être supérieur à 0' })
  amount!: number;

  @IsNumber()
  @Min(0)
  @IsOptional()
  discountAmount?: number; // remise appliquée au moment du paiement

  @IsEnum(PaymentMethod)
  paymentMethod!: PaymentMethod;

  @IsEnum(PaymentType)
  @IsOptional()
  paymentType?: PaymentType;

  @IsIn(['PAID', 'PARTIAL'], {
    message: 'Le statut doit être PAID ou PARTIAL',
  })
  paymentStatus!: PaymentStatus;

  @IsString()
  @IsOptional()
  notes?: string;
}

export class CreateDepositDto {
  @IsNumber()
  @Min(0.01, { message: "Le montant de l'acompte doit être supérieur à 0" })
  amount!: number;

  @IsString()
  @IsOptional()
  notes?: string;
}
