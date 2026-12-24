import { Shop } from '../../common/shop';
import { ApiProperty } from '@nestjs/swagger';
import { PaymentMethod, PaymentType } from '../../orders/entities/order-payment.entity';
import { DeliveryType, OrderStatus } from '../../orders/entities/order.entity';
import { PaymentStatus } from '../../orders/enums/payment-status.enum';
import { RefundDto } from './refund.response.dto';

export class PaymentHistoryItemDto {
  @ApiProperty({ enum: Shop, enumName: 'Shop' })
  shop!: Shop;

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

export class DailyRefundDto extends RefundDto {
  orderNumber!: string;
  customerName!: string;
}

/** Les espèces d'une boutique sur la journée. */
export class CashBoxDto {
  @ApiProperty({ enum: Shop, enumName: 'Shop' })
  shop!: Shop;

  cashIn!: number;
  refunded!: number;
  netCash!: number;
}

export class DailyPaymentsSummaryDto {
  cashBoxes!: CashBoxDto[];

  totalRefunded!: number;
  /** Encaissé moins remboursé. */
  netCollected!: number;
  /** Ce que la caisse doit contenir en plus à la fin du jour. */
  netCash!: number;
  refunds!: DailyRefundDto[];

  date!: string;
  totalOrders!: number;
  totalCollected!: number;
  fullyPaid!: number;
  partiallyPaid!: number;
  orders!: DailyPaymentItemDto[];
}
