import { formatPrice } from '@boura/storefront/format';
import { format, parseISO } from 'date-fns';
import { fr } from 'date-fns/locale';

export { formatPrice };

export function formatDate(date: string | Date, formatStr = 'd MMMM yyyy'): string {
  // `new Date('2027-01-10')` lit minuit UTC : la veille pour un acheteur en Amérique
  const dateObj = typeof date === 'string' ? parseISO(date) : date;
  return format(dateObj, formatStr, { locale: fr });
}

export function truncate(text: string, maxLength: number): string {
  if (text.length <= maxLength) return text;
  return text.slice(0, maxLength).trim() + '...';
}
/**
 * Horaires saisis dans l'admin, une plage par ligne ou séparées par « ; » :
 * « Dimanche : 11h - 17h » → le jour et les heures face à face.
 */
export function hourLines(hours: string): [day: string, hours: string][] {
  return hours
    .split(/[\n;]/)
    .map((line) => line.trim())
    .filter(Boolean)
    .map((line) => {
      // Seul le premier « : » sépare le jour de ses heures
      const [day, ...rest] = line.split(/\s*:\s+/);
      return [day, rest.join(' : ')];
    });
}

/** « 09:00 » → « 9 h », « 14:30 » → « 14 h 30 ». */
export function formatHour(time: string): string {
  const [hours, minutes] = time.split(':');
  return `${Number(hours)} h${minutes && minutes !== '00' ? ` ${minutes}` : ''}`;
}
