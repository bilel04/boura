import { ApiProperty } from '@nestjs/swagger';
import { Transform } from 'class-transformer';
import { IsEnum, IsIn, IsISO8601, IsNumber, IsOptional, IsString, IsUUID, MaxLength, Min, MinLength } from 'class-validator';
import { Shop } from '../../common/shop';
import { DeliveryStatus, FailureReason } from '../entities/delivery.entity';

/** Les motifs qu'un livreur peut donner. */
export const COURIER_REASONS = [
  FailureReason.NOBODY, FailureReason.ADDRESS_NOT_FOUND, FailureReason.REFUSED,
  FailureReason.NO_CASH, FailureReason.OTHER,
];

const trimmed = ({ value }: { value: unknown }) => (typeof value === 'string' ? value.trim() : value);

export class CourierActionDto {
  /** Créé par le téléphone : une action renvoyée après une coupure ne compte qu'une fois. */
  @IsUUID()
  actionId!: string;

  /** Heure du geste, quand l'action a attendu le réseau. */
  @IsOptional()
  @IsISO8601()
  at?: string;
}

export class DeliverDto extends CourierActionDto {
  @Transform(trimmed)
  @IsString()
  @MinLength(2, { message: 'Indiquez qui a reçu le bouquet' })
  @MaxLength(100)
  deliveredTo!: string;

  /** Le montant affiché et reçu en espèces ; 0 quand rien n'était à encaisser. */
  @IsNumber({ maxDecimalPlaces: 2 })
  @Min(0)
  collected!: number;
}

export class FailDeliveryDto extends CourierActionDto {
  @IsIn(COURIER_REASONS, { message: 'Choisissez une raison' })
  @IsEnum(FailureReason)
  @ApiProperty({ enum: FailureReason, enumName: 'FailureReason' })
  reason!: FailureReason;

  @IsOptional()
  @Transform(trimmed)
  @IsString()
  @MaxLength(300)
  note?: string;
}

/**
 * Un arrêt tel que le livreur le voit, champ par champ. L'adresse, le repère et le
 * téléphone disparaissent dès que la livraison est faite, manquée ou annulée.
 */
export class CourierStopDto {
  id!: string;
  orderNumber!: string;

  @ApiProperty({ enum: DeliveryStatus, enumName: 'DeliveryStatus' })
  status!: DeliveryStatus;

  date!: string;
  slotStart!: string | null;
  slotEnd!: string | null;

  @ApiProperty({ enum: Shop, enumName: 'Shop' })
  shop!: Shop;

  /** La commande a été annulée : le bouquet revient à la boutique. */
  cancelled!: boolean;
  /** Le bouquet est prêt : on peut partir. */
  ready!: boolean;
  /** Pourquoi on ne peut pas partir, quand ce n'est pas la préparation. */
  blocked!: string | null;
  /** Qui attend le bouquet. */
  name!: string;
  bouquets!: number;
  /** Espèces à recevoir ; 0 quand tout est réglé ou que l'arrêt est terminé. */
  amountDue!: number;
  address!: string | null;
  zone!: string | null;
  landmark!: string | null;
  phone!: string | null;
  deliveredTo!: string | null;
  collected!: number;
  @ApiProperty({ enum: FailureReason, enumName: 'FailureReason', nullable: true })
  failureReason!: FailureReason | null;
  closedAt!: Date | null;
}

export class CourierTourDto {
  date!: string;
  /** Espèces chez le livreur, à remettre à la boutique. */
  cashHeld!: number;
  stops!: CourierStopDto[];
}
