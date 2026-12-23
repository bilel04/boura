import { IsBoolean, IsDateString, IsOptional, IsUUID, Matches } from 'class-validator';
import { DATE_PATTERN } from '../../slots/dto/slot.dto';

export class RescheduleOrderDto {
  @Matches(DATE_PATTERN, { message: 'Date attendue au format AAAA-MM-JJ' })
  @IsDateString({ strict: true }, { message: 'Cette date n’existe pas' })
  deliveryDate!: string;

  @IsUUID()
  slotId!: string;

  @IsOptional()
  @IsBoolean()
  overbook?: boolean;
}
