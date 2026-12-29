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
