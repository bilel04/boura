import { ApiProperty } from '@nestjs/swagger';
import { ArrayMaxSize, IsArray, IsDateString, IsEnum, IsUUID, Matches, ValidateIf } from 'class-validator';
import { Shop } from '../../common/shop';
import { OrderStatus } from '../../orders/entities/order.entity';
import { DeliveryStatus, FailureReason } from '../entities/delivery.entity';

const DAY = /^\d{4}-\d{2}-\d{2}$/;

export class ToursQueryDto {
  @Matches(DAY)
  @IsDateString({ strict: true })
  date!: string;

  @IsEnum(Shop)
  @ApiProperty({ enum: Shop, enumName: 'Shop' })
  shop!: Shop;
}

export class TourDaysQueryDto {
  @Matches(DAY)
  @IsDateString({ strict: true })
  from!: string;

  @IsEnum(Shop)
  @ApiProperty({ enum: Shop, enumName: 'Shop' })
  shop!: Shop;
}

/** Un jour de la bande : combien de livraisons, et la première heure. */
export class TourDayDto {
  date!: string;
  deliveries!: number;
  start!: string | null;
  end!: string | null;
}

export class SaveTourDto {
  @IsUUID()
  courierId!: string;

  @Matches(DAY)
  date!: string;

  @IsEnum(Shop)
  @ApiProperty({ enum: Shop, enumName: 'Shop' })
  shop!: Shop;

  /** Début du créneau ; `null` pour les commandes à heure libre. */
  @ValidateIf((dto: SaveTourDto) => dto.slotStart !== null)
  @Matches(/^\d{2}:\d{2}$/)
  @ApiProperty({ type: String, nullable: true })
  slotStart!: string | null;

  /** Les arrêts pas encore partis, dans l'ordre voulu. Une commande absente est retirée. */
  @IsArray()
  @ArrayMaxSize(50)
  @IsUUID(undefined, { each: true })
  orderIds!: string[];

  /** Les arrêts pas encore partis que l'écran affichait : un changement fait ailleurs est refusé. */
  @IsArray()
  @ArrayMaxSize(50)
  @IsUUID(undefined, { each: true })
  previous!: string[];
}

export class TourSlotDto {
  start!: string | null;
  end!: string | null;
}

export class TourDeliveryDto {
  id!: string;
  courierId!: string;
  courierName!: string;

  @ApiProperty({ enum: DeliveryStatus, enumName: 'DeliveryStatus' })
  status!: DeliveryStatus;

  /** Le livreur ne peut plus répondre : la commande peut être confiée à un autre. */
  stranded!: boolean;
  position!: number;

  @ApiProperty({ enum: FailureReason, enumName: 'FailureReason', nullable: true })
  failureReason!: FailureReason | null;

  failureNote!: string | null;
  closedAt!: Date | null;
}

export class TourOrderDto {
  id!: string;
  orderNumber!: string;
  slotStart!: string | null;
  name!: string;
  zone!: string | null;
  bouquets!: number;
  amountDue!: number;
  isGift!: boolean;

  @ApiProperty({ enum: OrderStatus, enumName: 'OrderStatus' })
  status!: OrderStatus;

  /** Le dernier arrêt de la commande ; un échec la remet à affecter. */
  delivery!: TourDeliveryDto | null;
}

export class TourCourierDto {
  id!: string;
  name!: string;
  accessEndsOn!: string | null;
  /** Peut recevoir de nouveaux arrêts ce jour-là. */
  available!: boolean;
}

export class ToursDto {
  date!: string;

  @ApiProperty({ enum: Shop, enumName: 'Shop' })
  shop!: Shop;

  slots!: TourSlotDto[];
  orders!: TourOrderDto[];
  couriers!: TourCourierDto[];
}

/** Ce qu'un livreur a encore en main : à voir avant de couper son accès. */
export class CourierLoadDto {
  pendingDeliveries!: number;
  cashHeld!: number;
}
