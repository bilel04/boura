import { ApiProperty } from '@nestjs/swagger';
import { SETTING_KEYS, type SettingKey } from '../settings.definitions';

/** Seuls les réglages déclarés publics sont présents. */
export class PublicSettingsDto {
  popularityMinOrders?: number;
  popularityWindowDays?: number;
  newBadgeDays?: number;
  sameDayCutoffHour?: number;
  prepHours?: number;
  bookingHorizonDays?: number;
}

export class SettingViewDto {
  @ApiProperty({ enum: SETTING_KEYS, enumName: 'SettingKey' })
  key!: SettingKey;

  @ApiProperty({ enum: ['catalogue', 'livraison'], enumName: 'SettingGroup' })
  group!: 'catalogue' | 'livraison';

  value!: number;

  @ApiProperty({ enum: ['database', 'environment', 'default'], enumName: 'SettingSource' })
  source!: 'database' | 'environment' | 'default';

  fallbackValue!: number;
  min!: number;
  max!: number;
}

export class PopularityStateDto {
  countedOrders!: number;
  windowDays!: number;
  minOrders!: number;
}

export class AdminSettingsDto {
  settings!: SettingViewDto[];
  popularity!: PopularityStateDto;
}
