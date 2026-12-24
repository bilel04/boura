import { IsInt, IsOptional, Max, Min } from 'class-validator';
import { SETTING_DEFINITIONS } from '../settings.definitions';

const popularityMinOrders = SETTING_DEFINITIONS.popularityMinOrders;
const popularityWindowDays = SETTING_DEFINITIONS.popularityWindowDays;
const newBadgeDays = SETTING_DEFINITIONS.newBadgeDays;
const sameDayCutoffHour = SETTING_DEFINITIONS.sameDayCutoffHour;
const prepHours = SETTING_DEFINITIONS.prepHours;
const bookingHorizonDays = SETTING_DEFINITIONS.bookingHorizonDays;
const paymentHours = SETTING_DEFINITIONS.paymentHours;

/**
 * Chaque champ est optionnel. `null` rétablit la valeur de repli (variable
 * d'environnement, puis défaut) : `@IsOptional` laisse passer `null` et `undefined`.
 */
export class UpdateSettingsDto {
  @IsOptional()
  @IsInt({ message: 'Entier attendu' })
  @Min(popularityMinOrders.min, { message: `Minimum ${popularityMinOrders.min}` })
  @Max(popularityMinOrders.max, { message: `Maximum ${popularityMinOrders.max}` })
  popularityMinOrders?: number | null;

  @IsOptional()
  @IsInt({ message: 'Entier attendu' })
  @Min(popularityWindowDays.min, { message: `Minimum ${popularityWindowDays.min} jour` })
  @Max(popularityWindowDays.max, { message: `Maximum ${popularityWindowDays.max} jours` })
  popularityWindowDays?: number | null;

  @IsOptional()
  @IsInt({ message: 'Entier attendu' })
  @Min(newBadgeDays.min, { message: `Minimum ${newBadgeDays.min}` })
  @Max(newBadgeDays.max, { message: `Maximum ${newBadgeDays.max} jours` })
  newBadgeDays?: number | null;

  @IsOptional()
  @IsInt({ message: 'Entier attendu' })
  @Min(sameDayCutoffHour.min, { message: `Minimum ${sameDayCutoffHour.min}` })
  @Max(sameDayCutoffHour.max, { message: `Maximum ${sameDayCutoffHour.max}` })
  sameDayCutoffHour?: number | null;

  @IsOptional()
  @IsInt({ message: 'Entier attendu' })
  @Min(prepHours.min, { message: `Minimum ${prepHours.min}` })
  @Max(prepHours.max, { message: `Maximum ${prepHours.max} heures` })
  prepHours?: number | null;

  @IsOptional()
  @IsInt({ message: 'Entier attendu' })
  @Min(bookingHorizonDays.min, { message: `Minimum ${bookingHorizonDays.min} jour` })
  @Max(bookingHorizonDays.max, { message: `Maximum ${bookingHorizonDays.max} jours` })
  bookingHorizonDays?: number | null;

  @IsOptional()
  @IsInt({ message: 'Entier attendu' })
  @Min(paymentHours.min, { message: `Minimum ${paymentHours.min} heures` })
  @Max(paymentHours.max, { message: `Maximum ${paymentHours.max} heures` })
  paymentHours?: number | null;
}
