import { Shop } from '../../common/shop';
import { ApiProperty } from '@nestjs/swagger';
import { ProductType } from '../entities/order-item.entity';
import { DeliveryType, OrderSource, OrderStatus, PaymentChoice } from '../entities/order.entity';
import { PaymentStatus } from '../enums/payment-status.enum';

export class OrderCompositionLineDto {
  productId!: string;
  productName!: string;
  quantity!: number;
  unitPrice!: number;
}

export class OrderLineDto {
  id!: string;
  orderId!: string;

  @ApiProperty({ enum: ProductType, enumName: 'ProductType' })
  productType!: ProductType;

  bouquetId?: string | null;
  bouquetName!: string;
  bouquetImage?: string | null;
  customComposition?: OrderCompositionLineDto[] | null;
  quantity!: number;
  unitPrice!: number;
  subtotal!: number;
  createdAt!: Date;
}

export class OrderStatusEventDto {
  @ApiProperty({ enum: OrderStatus, enumName: 'OrderStatus' })
  status!: OrderStatus;

  changedAt!: string;
  note?: string;
  by?: string;
}

/** La preuve qu'attend un acheteur qui n'était pas là. */
export class PublicRefundDto {
  amount!: number;
  at!: Date;
}

export class HandedOverDto {
  to!: string;
  at!: Date;
}

/** Commande vue par son client : ni notes internes ni auteur. */
export class PublicOrderDto {
  id!: string;
  orderNumber!: string;
  verificationToken!: string;
  customerName!: string;
  customerEmail!: string;
  customerPhone!: string;

  @ApiProperty({ enum: DeliveryType, enumName: 'DeliveryType' })
  deliveryType!: DeliveryType;

  @ApiProperty({ enum: Shop, enumName: 'Shop' })
  shop!: Shop;

  deliveryAddress?: string | null;
  isGift!: boolean;
  recipientName?: string | null;
  recipientPhone?: string | null;
  cardMessage?: string | null;
  cardAnonymous!: boolean;

  @ApiProperty({ type: String, format: 'date' })
  deliveryDate!: Date;

  deliveryTime?: string | null;
  slotId?: string | null;
  slotStart?: string | null;
  slotEnd?: string | null;
  deliveryNotes?: string | null;
  deliveryZone?: string;
  deliveryPrice!: number;
  totalAmount!: number;

  @ApiProperty({ enum: OrderStatus, enumName: 'OrderStatus' })
  status!: OrderStatus;

  @ApiProperty({ enum: PaymentStatus, enumName: 'PaymentStatus' })
  paymentStatus!: PaymentStatus;

  @ApiProperty({ enum: PaymentChoice, enumName: 'PaymentChoice', required: false, nullable: true })
  paymentChoice?: PaymentChoice | null;

  paymentDueAt?: Date | null;
  discountAmount!: number;
  finalAmount!: number;
  paidAmount!: number;
  depositAmount!: number;

  @ApiProperty({ enum: OrderSource, enumName: 'OrderSource' })
  orderSource!: OrderSource;

  items!: OrderLineDto[];
  createdAt!: Date;
  updatedAt?: Date;
  /** À qui le livreur a remis le bouquet, sur le suivi d'une commande livrée. */
  handedOver?: HandedOverDto | null;
  /** Les sommes rendues, hors écritures annulées. */
  refunds?: PublicRefundDto[];
  /** La boutique doit encore rendre de l'argent. */
  refundDue?: boolean;
}

export class AdminOrderDto extends PublicOrderDto {

  stockTakenAt?: Date | null;
  closedAt?: Date | null;
  clientRequestId?: string | null;
  refundedAmount!: number;
  refundPending!: boolean;
  cancelReason?: string | null;
  refundClosedReason?: string | null;
  refundClosedBy?: string | null;
  refundClosedAt?: Date | null;
  notes?: string | null;
  workshopNote?: string | null;
  discountNotes?: string | null;
  createdBy?: string | null;
  statusHistory?: OrderStatusEventDto[];
}

export class PaginatedOrdersDto {
  data!: AdminOrderDto[];
  total!: number;
  page!: number;
  limit!: number;
  totalPages!: number;
}
