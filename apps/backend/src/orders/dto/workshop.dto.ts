import { ApiProperty } from '@nestjs/swagger';
import { Transform } from 'class-transformer';
import { IsDateString, IsEnum, IsIn, IsOptional, IsString, Matches, MaxLength } from 'class-validator';
import { Shop } from '../../common/shop';
import { DeliveryType, OrderStatus } from '../entities/order.entity';

/** Les colonnes entre lesquelles l'atelier fait passer une commande. */
export const WORKSHOP_STEPS = [OrderStatus.CONFIRMED, OrderStatus.PREPARING, OrderStatus.READY];

export class WorkshopNoteDto {
  @Transform(({ value }: { value: unknown }) => (typeof value === 'string' ? value.trim() : value))
  @IsString()
  @MaxLength(300)
  note!: string;
}

export class WorkshopQueryDto {
  /** Jour à préparer (AAAA-MM-JJ) ; aujourd'hui à défaut. */
  @IsOptional()
  @Matches(/^\d{4}-\d{2}-\d{2}$/)
  @IsDateString({ strict: true })
  date?: string;

  /** Ignorée pour une fleuriste : elle ne voit que son atelier. */
  @IsOptional()
  @IsEnum(Shop)
  @ApiProperty({ enum: Shop, enumName: 'Shop', required: false })
  shop?: Shop;
}

export class WorkshopDaysQueryDto {
  @Matches(/^\d{4}-\d{2}-\d{2}$/)
  @IsDateString({ strict: true })
  from!: string;

  /** Ignorée pour une fleuriste : elle ne voit que son atelier. */
  @IsOptional()
  @IsEnum(Shop)
  @ApiProperty({ enum: Shop, enumName: 'Shop', required: false })
  shop?: Shop;
}

export class WorkshopDayCountDto {
  date!: string;
  /** Commandes à préparer ou prêtes ; aujourd'hui compte aussi les retards. */
  orders!: number;
  /** Première heure attendue ce jour-là. */
  start!: string | null;
}

export class WorkshopMoveDto {
  /** La colonne affichée au moment du geste : un autre écran a pu avancer la commande. */
  @IsIn(WORKSHOP_STEPS)
  @ApiProperty({ enum: OrderStatus, enumName: 'OrderStatus' })
  from!: OrderStatus;

  @IsIn(WORKSHOP_STEPS)
  @ApiProperty({ enum: OrderStatus, enumName: 'OrderStatus' })
  status!: OrderStatus;
}

export class WorkshopStemDto {
  name!: string;
  quantity!: number;
}

export class WorkshopLineDto {
  name!: string;
  quantity!: number;
  /** Tiges d'un bouquet. */
  composition!: WorkshopStemDto[];
}

/** Ce que voit l'atelier, champ par champ : ni montant, ni téléphone, ni e-mail, ni adresse. */
export class WorkshopOrderDto {
  id!: string;
  orderNumber!: string;

  @ApiProperty({ enum: OrderStatus, enumName: 'OrderStatus' })
  status!: OrderStatus;

  date!: string;
  slotStart!: string | null;
  slotEnd!: string | null;

  @ApiProperty({ enum: DeliveryType, enumName: 'DeliveryType' })
  deliveryType!: DeliveryType;

  /** Nom de la zone seulement ; vide pour un retrait. */
  deliveryZone!: string | null;

  recipientName!: string | null;
  cardMessage!: string | null;
  /** Nom à signer sur la carte ; vide si l'envoi est anonyme. */
  signature!: string | null;
  workshopNote!: string | null;
  lines!: WorkshopLineDto[];
}

export class WorkshopNeedDto {
  productId!: string;
  name!: string;
  needed!: number;
  inStock!: number;
  missing!: number;
}

export class WorkshopDayDto {
  date!: string;

  @ApiProperty({ enum: Shop, enumName: 'Shop' })
  shop!: Shop;

  orders!: WorkshopOrderDto[];
  /** Tiges des commandes pas encore commencées, comparées au stock commun. */
  stems!: WorkshopNeedDto[];
}
