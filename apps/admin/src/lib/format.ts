import { format } from 'date-fns';
import { fr } from 'date-fns/locale';

const tnd = new Intl.NumberFormat("fr-FR", { minimumFractionDigits: 3, maximumFractionDigits: 3 });

export function formatPrice(amount: number): string {
  return `${tnd.format(Number(amount))} TND`;
}

export function formatDate(date: string | Date, formatStr = 'd MMMM yyyy'): string {
  const dateObj = typeof date === 'string' ? new Date(date) : date;
  return format(dateObj, formatStr, { locale: fr });
}

export function truncate(text: string, maxLength: number): string {
  if (text.length <= maxLength) return text;
  return text.slice(0, maxLength).trim() + '...';
}