import { ApiProperty } from '@nestjs/swagger';
import { PaymentMethod, PaymentType } from '../../orders/entities/order-payment.entity';
import { DeliveryType, OrderStatus } from '../../orders/entities/order.entity';
import { PaymentStatus } from '../../orders/enums/payment-status.enum';

export class PaymentHistoryItemDto {
  id!: string;
  amount!: number;

  @ApiProperty({ enum: PaymentMethod, enumName: 'PaymentMethod' })
  paymentMethod!: PaymentMethod;

  @ApiProperty({ enum: PaymentType, enumName: 'PaymentType' })
  paymentType!: PaymentType;

  @ApiProperty({ enum: PaymentStatus, enumName: 'PaymentStatus' })
  paymentStatus!: PaymentStatus;

  notes?: string | null;
  paidAt!: Date;
}

export class DailyPaymentItemDto {
  id!: string;
  orderNumber!: string;
  customerName!: string;
  customerPhone!: string;

  @ApiProperty({ enum: OrderStatus, enumName: 'OrderStatus' })
  status!: OrderStatus;

  @ApiProperty({ enum: PaymentStatus, enumName: 'PaymentStatus' })
  paymentStatus!: PaymentStatus;

  @ApiProperty({ enum: PaymentMethod, enumName: 'PaymentMethod' })
  paymentMethod!: PaymentMethod;

  @ApiProperty({ enum: PaymentType, enumName: 'PaymentType' })
  paymentType!: PaymentType;

  totalAmount!: number;
  finalAmount!: number;
  paidAmount!: number;
  depositAmount!: number;
  remainingAmount!: number;
  paymentLabel!: string;

  @ApiProperty({ enum: DeliveryType, enumName: 'DeliveryType' })
  deliveryType!: DeliveryType;

  @ApiProperty({ type: String, format: 'date' })
  deliveryDate!: Date;

  paymentHistory!: PaymentHistoryItemDto[];
}

export class DailyPaymentsSummaryDto {
  date!: string;
  totalOrders!: number;
  totalCollected!: number;
  fullyPaid!: number;
  partiallyPaid!: number;
  orders!: DailyPaymentItemDto[];
}
