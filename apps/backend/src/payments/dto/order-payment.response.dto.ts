import { Shop } from '../../common/shop';
import { ApiProperty } from '@nestjs/swagger';
import { PaymentMethod, PaymentType } from '../../orders/entities/order-payment.entity';
import { PaymentStatus } from '../../orders/enums/payment-status.enum';

export class OrderPaymentDto {
  @ApiProperty({ enum: Shop, enumName: 'Shop' })
  shop!: Shop;

  id!: string;
  orderId!: string;
  amount!: number;
  discountAmount!: number;

  @ApiProperty({ enum: PaymentMethod, enumName: 'PaymentMethod' })
  paymentMethod!: PaymentMethod;

  @ApiProperty({ enum: PaymentType, enumName: 'PaymentType' })
  paymentType!: PaymentType;

  @ApiProperty({ enum: PaymentStatus, enumName: 'PaymentStatus' })
  paymentStatus!: PaymentStatus;

  notes?: string | null;
  createdBy?: string | null;
  paidAt!: Date;
  createdAt!: Date;
}
