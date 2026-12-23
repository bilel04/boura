import { ApiProperty } from '@nestjs/swagger';
import { ProductType } from '../../orders/entities/order-item.entity';
import { DeliveryType, OrderSource, OrderStatus } from '../../orders/entities/order.entity';
import { PaymentStatus } from '../../orders/enums/payment-status.enum';

export class GdprCustomerDto {
  name!: string;
  email!: string;
  phone!: string;
}

export class GdprDeliveryDto {
  @ApiProperty({ enum: DeliveryType, enumName: 'DeliveryType' })
  type!: DeliveryType;

  address!: string | null;

  @ApiProperty({ type: String, format: 'date' })
  date!: Date;

  time!: string | null;
  notes!: string | null;
  zone!: string | null;
}

export class GdprAmountsDto {
  total!: number;
  discount!: number;
  final!: number;
  paid!: number;
  refunded!: number;
}

export class GdprItemDto {
  @ApiProperty({ enum: ProductType, enumName: 'ProductType' })
  type!: ProductType;

  name!: string;
  quantity!: number;
  unitPrice!: number;
  subtotal!: number;
}

export class GdprOrderDto {
  orderNumber!: string;

  @ApiProperty({ enum: OrderStatus, enumName: 'OrderStatus' })
  status!: OrderStatus;

  @ApiProperty({ enum: PaymentStatus, enumName: 'PaymentStatus' })
  paymentStatus!: PaymentStatus;

  customer!: GdprCustomerDto;
  delivery!: GdprDeliveryDto;
  amounts!: GdprAmountsDto;
  items!: GdprItemDto[];
  notes!: string | null;

  @ApiProperty({ enum: OrderSource, enumName: 'OrderSource' })
  source!: OrderSource;

  createdAt!: Date;
}

export class GdprExportDto {
  exportedAt!: string;
  email!: string;
  totalOrders!: number;
  orders!: GdprOrderDto[];
}
