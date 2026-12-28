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

/** « 09:00 » → « 9 h », « 14:30 » → « 14 h 30 ». */
export function formatHour(time: string): string {
  const [hours, minutes] = time.split(":");
  return `${Number(hours)} h${minutes && minutes !== "00" ? ` ${minutes}` : ""}`;
}

export const formatHours = (start: string, end: string) => `${formatHour(start)} – ${formatHour(end)}`;

const dayInTunis = new Intl.DateTimeFormat("en-CA", { timeZone: "Africa/Tunis" });
const shortDay = new Intl.DateTimeFormat("fr-FR", { timeZone: "UTC", weekday: "short", day: "numeric", month: "short" });

/** La date du jour à la boutique, `AAAA-MM-JJ`. */
export const shopToday = () => dayInTunis.format(new Date());

export const addDaysTo = (date: string, days: number) =>
  new Date(Date.parse(date) + days * 86_400_000).toISOString().slice(0, 10);

/** « 2026-12-28 » → « lun. 28 déc. ». */
export const formatShortDay = (date: string) => shortDay.format(new Date(date));

export const capitalize = (text: string) => text.charAt(0).toUpperCase() + text.slice(1);
export const uncapitalize = (text: string) => text.charAt(0).toLowerCase() + text.slice(1);

/** « Amira Ben Salah » → « AB ». */
export const initialsOf = (name: string) => name.split(" ").map((part) => part[0]).join("").toUpperCase().slice(0, 2);

const dayMonth = new Intl.DateTimeFormat("fr-FR", { timeZone: "UTC", day: "numeric", month: "short" });
const hourInTunis = new Intl.DateTimeFormat("fr-FR", { timeZone: "Africa/Tunis", hour: "2-digit", minute: "2-digit" });

/** L'année n'est écrite que si elle diffère de celle en cours. */
const yearIfOther = (day: string, today: string) => (day.slice(0, 4) === today.slice(0, 4) ? "" : ` ${day.slice(0, 4)}`);

/** « Aujourd’hui », « Demain, 5 déc. », sinon « Sam. 12 déc. », comptés à l'heure de Tunis. */
export function formatDeliveryDay(date: string, today = shopToday()): string {
  const day = date.slice(0, 10);
  if (day === today) return "Aujourd’hui";
  const named = day === addDaysTo(today, 1) ? `Demain, ${dayMonth.format(new Date(day))}` : capitalize(formatShortDay(day));
  return named + yearIfOther(day, today);
}

/** « 4 déc. 17:42 », à l'heure de Tunis. */
export function formatMoment(instant: string, today = shopToday()): string {
  const date = new Date(instant);
  const day = dayInTunis.format(date);
  return `${dayMonth.format(new Date(day))}${yearIfOther(day, today)} ${hourInTunis.format(date)}`;
}

/** « 9 h 42 », à l'heure de Tunis. */
export const formatInstantHour = (instant: string) => formatHour(hourInTunis.format(new Date(instant)));

/** « 31 déc. », avec l'année si elle diffère de celle en cours. */
export const formatDayMonth = (date: string, today = shopToday()) =>
  dayMonth.format(new Date(date.slice(0, 10))) + yearIfOther(date, today);

/** « Aujourd’hui 8 h 02 », « Hier 17 h 30 », « 15 déc. 18 h 05 », à l'heure de Tunis. */
export function formatSeen(instant: string, today = shopToday()): string {
  const day = dayInTunis.format(new Date(instant));
  const name = day === today ? "Aujourd’hui" : day === addDaysTo(today, -1) ? "Hier" : formatDayMonth(day, today);
  return `${name} ${formatInstantHour(instant)}`;
}
