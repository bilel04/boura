import { toHourMinute } from '../slots/slot-rules';

const HOUR = 3_600_000;
/** En dessous, le client n'a pas le temps de payer : le créneau ne se réserve pas d'avance. */
export const MIN_PAYMENT_HOURS = 2;

export interface DueRules {
  paymentHours: number;
  prepHours: number;
}

/**
 * Échéance d'un paiement d'avance : le délai réglé, sans dépasser le moment où
 * l'atelier doit commencer. `null` quand il reste trop peu de temps pour payer.
 * Les heures de créneau sont celles de Tunis (UTC+1, sans heure d'été).
 */
export function paymentDueAt(date: string, slotStart: string, rules: DueRules, now = new Date()): Date | null {
  const prepStart = new Date(`${date}T${toHourMinute(slotStart)}:00+01:00`).getTime() - rules.prepHours * HOUR;
  const due = Math.min(now.getTime() + rules.paymentHours * HOUR, prepStart);
  return due - now.getTime() >= MIN_PAYMENT_HOURS * HOUR ? new Date(due) : null;
}
