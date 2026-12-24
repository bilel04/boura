import { Shop } from '../../common/shop';
import { ApiProperty } from '@nestjs/swagger';
import { Transform, Type } from 'class-transformer';
import { IsBoolean, IsEnum, IsIn, IsInt, IsOptional, IsString, Matches, Max, MaxLength, Min, ValidateIf } from 'class-validator';
import { DeliveryType } from '../../orders/entities/order.entity';

export const DATE_PATTERN = /^\d{4}-(0[1-9]|1[0-2])-(0[1-9]|[12]\d|3[01])$/;
export const TIME_PATTERN = /^([01]\d|2[0-3]):[0-5]\d$/;

const UUID = '[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}';
const UUID_LIST = new RegExp(`^${UUID}(,${UUID}){0,29}$`, 'i');

export class SlotRangeDto {
  @IsOptional()
  @IsEnum(Shop)
  @ApiProperty({ enum: Shop, enumName: 'Shop', required: false })
  shop?: Shop;

  @Matches(DATE_PATTERN, { message: 'Date attendue au format AAAA-MM-JJ' })
  from!: string;

  @Matches(DATE_PATTERN, { message: 'Date attendue au format AAAA-MM-JJ' })
  to!: string;
}

export class AvailabilityQueryDto extends SlotRangeDto {
  @IsEnum(DeliveryType)
  type!: DeliveryType;

  /** Livraison : la zone choisie désigne la boutique. */
  @IsOptional()
  @IsString()
  @MaxLength(100)
  zone?: string;

  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(100)
  quantity!: number;

  /** Identifiants du panier, séparés par des virgules : décide des créneaux du jour. */
  @IsOptional()
  @Matches(UUID_LIST, { message: 'Liste de bouquets invalide' })
  bouquets?: string;

  /** Ne garde que les créneaux qui laissent le temps de payer d'avance. */
  @IsOptional()
  @IsIn(['true', 'false'])
  prepaid?: string;
}

export class CreateSlotDto {
  @IsOptional()
  @IsEnum(Shop)
  @ApiProperty({ enum: Shop, enumName: 'Shop', required: false })
  shop?: Shop;

  @IsInt()
  @Min(0)
  @Max(6)
  weekday!: number;

  @Matches(TIME_PATTERN, { message: 'Heure attendue au format HH:MM' })
  startTime!: string;

  @Matches(TIME_PATTERN, { message: 'Heure attendue au format HH:MM' })
  endTime!: string;

  @IsInt()
  @Min(0)
  @Max(1000)
  capacity!: number;

  @IsOptional()
  @IsBoolean()
  allowsDelivery?: boolean;

  @IsOptional()
  @IsBoolean()
  allowsPickup?: boolean;

  @IsOptional()
  @IsBoolean()
  isActive?: boolean;
}

export class UpdateSlotDto {
  @IsOptional()
  @Matches(TIME_PATTERN, { message: 'Heure attendue au format HH:MM' })
  startTime?: string;

  @IsOptional()
  @Matches(TIME_PATTERN, { message: 'Heure attendue au format HH:MM' })
  endTime?: string;

  @IsOptional()
  @IsInt()
  @Min(0)
  @Max(1000)
  capacity?: number;

  @IsOptional()
  @IsBoolean()
  allowsDelivery?: boolean;

  @IsOptional()
  @IsBoolean()
  allowsPickup?: boolean;

  @IsOptional()
  @IsBoolean()
  isActive?: boolean;
}

export class SetSlotDayDto {
  /** `null` revient à la capacité de la semaine type. */
  @ValidateIf((dto: SetSlotDayDto) => dto.capacity !== null)
  @IsInt()
  @Min(0)
  @Max(1000)
  capacity!: number | null;

  @IsOptional()
  @IsString()
  @MaxLength(200)
  note?: string;
}

export class CloseDayDto {
  @IsOptional()
  @IsEnum(Shop)
  @ApiProperty({ enum: Shop, enumName: 'Shop', required: false })
  shop?: Shop;

  @Matches(DATE_PATTERN, { message: 'Date attendue au format AAAA-MM-JJ' })
  date!: string;

  @IsOptional()
  @Transform(({ value }: { value: unknown }) => (typeof value === 'string' ? value.trim() : value))
  @IsString()
  @MaxLength(200)
  note?: string;
}
