import {
  IsNumber,
  IsString,
  IsArray,
  IsOptional,
  ValidateNested,
  IsEnum,
} from 'class-validator';
import { Type } from 'class-transformer';
import { PaymentStatus } from 'src/orders/enums/payment-status.enum';

export class DailyStatDto {
  @IsString()
  date!: string;

  @IsNumber()
  orderDelta!: number;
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
  @IsString()
  id!: string;

  @IsString()
  createdAt!: string;

  @IsString()
  orderNumber!: string; // order_number

  @IsString()
  customerName!: string; 

  @IsString()
  customerEmail!: string; 

  @IsString()
  customerPhone!: string; 

  @IsString()
  @IsOptional()
  deliveryZone?: string

  @IsString()
  status!: string;

  @IsEnum(PaymentStatus)
  paymentStatus!: PaymentStatus;

  @IsNumber()
  totalAmount!: number;

  @IsNumber()
  finalAmount!: number;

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
