import { ApiProperty } from '@nestjs/swagger';
import { ProductType } from '../../orders/entities/order-item.entity';
import { DeliveryType, OrderSource, OrderStatus } from '../../orders/entities/order.entity';
import { TransferService, TransferStatus } from '../../payments/entities/money-transfer.entity';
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
  /** Nom donné au livreur à la remise. */
  receivedBy!: string | null;
}

export class GdprGiftDto {
  recipientName!: string | null;
  recipientPhone!: string | null;
  cardMessage!: string | null;
  anonymous!: boolean;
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

export class GdprTransferDto {
  @ApiProperty({ enum: TransferService, enumName: 'TransferService' })
  service!: TransferService;

  @ApiProperty({ enum: TransferStatus, enumName: 'TransferStatus' })
  status!: TransferStatus;

  senderName!: string | null;
  country!: string | null;
  createdAt!: Date;
}

export class GdprOrderDto {
  orderNumber!: string;

  @ApiProperty({ enum: OrderStatus, enumName: 'OrderStatus' })
  status!: OrderStatus;

  @ApiProperty({ enum: PaymentStatus, enumName: 'PaymentStatus' })
  paymentStatus!: PaymentStatus;

  customer!: GdprCustomerDto;
  delivery!: GdprDeliveryDto;

  @ApiProperty({ type: () => GdprGiftDto, nullable: true })
  gift!: GdprGiftDto | null;
  amounts!: GdprAmountsDto;
  items!: GdprItemDto[];
  moneyTransfers!: GdprTransferDto[];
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
