import {
  IsNumber,
  IsString,
  IsArray,
  IsOptional,
  ValidateNested,
  IsEnum,
} from 'class-validator';
import { Type } from 'class-transformer';
import { Column } from 'typeorm';
import { PaymentStatus } from 'src/orders/enums/payment-status.enum';

export class DailyStatDto {
  @IsNumber()
  count!: number;

  @IsNumber()
  revenue!: number;

  @IsNumber()
  @IsOptional()
  delta!: number | null;
}

export class WeeklySaleDto {
  @IsString()
  date!: string; // ISO "2026-04-09"

  @IsString()
  day!: string; // "Mer"

  @IsNumber()
  orders!: number;

  @IsNumber()
  revenue!: number;
}

export class RecentOrderDto {
  @Column({ name: 'order_number' })
  @IsString()
  orderNumber!: string; // order_number

  @Column({ name: 'customer_name' })
  @IsString()
  customerName!: string; 

  @Column({ name: 'customer_email' })
  @IsString()
  customerEmail!: string; 

  @Column({ name: 'customer_phone' })
  @IsString()
  customerPhone!: string; 

  @Column({ name: 'delivery_zone' })
  @IsString()
  @IsOptional()
  deliveryZone?: string

  @Column()
  @IsString()
  status!: string;

  @Column({ name: 'payment_status' })
  @IsEnum(PaymentStatus)
  paymentStatus!: PaymentStatus;

  @Column({ name: 'total_amount' })
  @IsNumber()
  totalAmount!: number;

  @IsNumber()
  itemCount!: number;
}

export class DashboardStatsDto {
  @ValidateNested()
  @Type(() => DailyStatDto)
  today!: DailyStatDto;

  @IsNumber()
  pending!: number; // status = PENDING

  @IsNumber()
  preparing!: number; // status = PREPARING

  @IsNumber()
  ready!: number; // status = READY

  @IsNumber()
  toDeliverToday!: number;

  @IsNumber()
  lowStockCount!: number;

  @IsArray()
  @ValidateNested({ each: true })
  @Type(() => WeeklySaleDto)
  weeklySales!: WeeklySaleDto[];

  @IsArray()
  @ValidateNested({ each: true })
  @Type(() => RecentOrderDto)
  recentOrders!: RecentOrderDto[];
}
