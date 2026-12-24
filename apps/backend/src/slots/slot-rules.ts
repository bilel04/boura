import { shopDay } from '../common/shop-day';

/** Heures de Tunis. La Tunisie n'a pas d'heure d'été : le décalage est fixe. */
const SHOP_OFFSET = '+01:00';
/** En dessous ou à ce seuil, le site affiche le nombre de places restantes. */
export const REMAINING_SHOWN_UP_TO = 3;

export const toHourMinute = (time: string): string => time.slice(0, 5);

export const weekdayOf = (date: string): number => new Date(`${date}T00:00:00Z`).getUTCDay();

export function addDays(date: string, days: number): string {
  const day = new Date(`${date}T00:00:00Z`);
  day.setUTCDate(day.getUTCDate() + days);
  return day.toISOString().slice(0, 10);
}

export interface BookingRules {
  prepHours: number;
  horizonDays: number;
  cutoffHour: number;
}

/** Pourquoi le site ne peut pas réserver ce créneau à cette date, hors places. */
export type Refusal = 'out-of-range' | 'too-soon' | 'same-day-closed';

export function webRefusal(
  date: string,
  startTime: string,
  rules: BookingRules,
  sameDayAllowed: boolean,
  now = new Date(),
): Refusal | null {
  const today = shopDay(now);
  if (date < today || date > addDays(today, rules.horizonDays)) return 'out-of-range';
  const startsAt = new Date(`${date}T${toHourMinute(startTime)}:00${SHOP_OFFSET}`);
  if (startsAt.getTime() - now.getTime() < rules.prepHours * 3_600_000) return 'too-soon';
  if (date === today) {
    const hour = new Date(now.getTime() + 3_600_000).getUTCHours();
    if (!sameDayAllowed || hour >= rules.cutoffHour) return 'same-day-closed';
  }
  return null;
}
