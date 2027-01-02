const capital = (value: string) => value.charAt(0).toUpperCase() + value.slice(1);

/** « Mardi 29 décembre », d'un jour sans heure (AAAA-MM-JJ). */
export const longDay = (day: string) =>
  capital(new Date(`${day}T12:00:00Z`).toLocaleDateString('fr-FR', { timeZone: 'UTC', weekday: 'long', day: 'numeric', month: 'long' }));

/** « Mardi 29 décembre à 13 h 37 », à l'heure de Tunis. */
export function longMoment(date: Date): string {
  const day = date.toLocaleDateString('en-CA', { timeZone: 'Africa/Tunis' });
  const [hours, minutes] = date.toLocaleTimeString('fr-FR', { timeZone: 'Africa/Tunis', hour: '2-digit', minute: '2-digit', hourCycle: 'h23' }).split(':');
  return `${longDay(day)} à ${Number(hours)} h ${minutes}`;
}

/** « Entre 14 h et 18 h », « À 10 h », ou rien. */
export function slotBetween(start?: string | null, end?: string | null): string | undefined {
  if (!start) return undefined;
  return end ? `Entre ${hour(start)} et ${hour(end)}` : `À ${hour(start)}`;
}

/** « 60,000 TND » */
export const money = (amount: number) => `${amount.toFixed(3).replace('.', ',')} TND`;

/** Un jour sans heure (AAAA-MM-JJ) : lu et écrit en UTC, il ne glisse pas. */
export function dayParts(day: string): { weekday: string; number: string; monthYear: string } {
  const date = new Date(`${day}T12:00:00Z`);
  const format = (options: Intl.DateTimeFormatOptions) => date.toLocaleDateString('fr-FR', { timeZone: 'UTC', ...options });
  return {
    weekday: format({ weekday: 'long' }),
    number: format({ day: 'numeric' }),
    monthYear: format({ month: 'long', year: 'numeric' }),
  };
}

/** « 10 h » ou « 10 h 30 » */
function hour(time: string): string {
  const [hours, minutes] = time.split(':');
  return `${Number(hours)} h${minutes === '00' ? '' : ` ${minutes}`}`;
}

/** « de 10 h à 12 h », « à 10 h », ou rien. */
export function slotLabel(start?: string | null, end?: string | null): string | null {
  if (!start) return null;
  return end ? `de ${hour(start)} à ${hour(end)}` : `à ${hour(start)}`;
}

export const paymentDeadline = (dueAt: Date) =>
  `${dueAt.toLocaleDateString('fr-TN', { timeZone: 'Africa/Tunis', weekday: 'long', day: 'numeric', month: 'long' })} à ${dueAt.toLocaleTimeString('fr-TN', { timeZone: 'Africa/Tunis', hour: '2-digit', minute: '2-digit', hourCycle: 'h23' })} (heure de Tunis)`;
