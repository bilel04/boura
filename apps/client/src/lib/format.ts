import { format } from 'date-fns';
import { fr } from 'date-fns/locale';

export function formatPrice(amount: number): string {
  return `${Number(amount).toFixed(3).replace('.', ',')} TND`;
}

export function formatDate(date: string | Date, formatStr = 'd MMMM yyyy'): string {
  const dateObj = typeof date === 'string' ? new Date(date) : date;
  return format(dateObj, formatStr, { locale: fr });
}

export function truncate(text: string, maxLength: number): string {
  if (text.length <= maxLength) return text;
  return text.slice(0, maxLength).trim() + '...';
}
/** « 09:00 » → « 9 h », « 14:30 » → « 14 h 30 ». */
export function formatHour(time: string): string {
  const [hours, minutes] = time.split(':');
  return `${Number(hours)} h${minutes && minutes !== '00' ? ` ${minutes}` : ''}`;
}
