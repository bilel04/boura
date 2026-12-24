import { Shop } from '../../common/shop';
import { ApiProperty } from '@nestjs/swagger';

export class SlotDto {
  @ApiProperty({ enum: Shop, enumName: 'Shop' })
  shop!: Shop;

  id!: string;
  weekday!: number;
  startTime!: string;
  endTime!: string;
  capacity!: number;
  allowsDelivery!: boolean;
  allowsPickup!: boolean;
  isActive!: boolean;
}

export class WeekSlotDto {
  weekday!: number;
  startTime!: string;
  endTime!: string;
  allowsDelivery!: boolean;
  allowsPickup!: boolean;
}

/** Ce que le site voit d'un créneau à une date. */
export class AvailableSlotDto {
  date!: string;
  slotId!: string;
  startTime!: string;
  endTime!: string;
  available!: boolean;
  /** Présent quand il ne reste que quelques places. */
  remaining?: number;
}

export class CalendarSlotDto {
  @ApiProperty({ enum: Shop, enumName: 'Shop' })
  shop!: Shop;

  slotId!: string;
  startTime!: string;
  endTime!: string;
  capacity!: number;
  taken!: number;
  /** La capacité de cette date diffère de la semaine type. */
  exception!: boolean;
  note?: string | null;
  allowsDelivery!: boolean;
  allowsPickup!: boolean;
}

export class CalendarDayDto {
  date!: string;
  closed!: boolean;
  slots!: CalendarSlotDto[];
}

export class ClosedDayOrderDto {
  @ApiProperty({ enum: Shop, enumName: 'Shop' })
  shop!: Shop;

  id!: string;
  orderNumber!: string;
  customerName!: string;
  customerPhone!: string;
  startTime?: string | null;
}

export class ClosedDayDto {
  date!: string;
  /** Commandes déjà prises ce jour-là : aucune n'est annulée. */
  orders!: ClosedDayOrderDto[];
}
