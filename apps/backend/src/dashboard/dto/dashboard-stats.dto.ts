import { ApiProperty } from '@nestjs/swagger';
import { DeliveryType, OrderStatus } from '../../orders/entities/order.entity';
import { PaymentStatus } from '../../orders/enums/payment-status.enum';

export class DailyStatDto {
  date!: string;
  orderDelta!: number;
  count!: number;
  revenue!: number;
  delta!: number | null;
}

export class WeeklySaleDto {
  date!: string; // ISO "2026-04-09"
  day!: string; // "Mer"
  orders!: number;
  revenue!: number;
}

export class RecentOrderDto {
  id!: string;
  createdAt!: string;
  orderNumber!: string;
  customerName!: string;
  customerEmail!: string;
  customerPhone!: string;
  deliveryZone?: string | null;

  @ApiProperty({ enum: DeliveryType, enumName: 'DeliveryType' })
  deliveryType!: DeliveryType;

  @ApiProperty({ enum: OrderStatus, enumName: 'OrderStatus' })
  status!: OrderStatus;

  @ApiProperty({ enum: PaymentStatus, enumName: 'PaymentStatus' })
  paymentStatus!: PaymentStatus;

  totalAmount!: number;
  finalAmount!: number;
  itemCount!: number;
}

export class DashboardStatsDto {
  today!: DailyStatDto;
  pending!: number; // status = PENDING
  preparing!: number; // status = PREPARING
  ready!: number; // status = READY
  toDeliverToday!: number;
  lowStockCount!: number;
  weeklySales!: WeeklySaleDto[];
  recentOrders!: RecentOrderDto[];
}
