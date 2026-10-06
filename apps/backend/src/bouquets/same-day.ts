/**
 * « Livrable aujourd'hui » (décisions D2, D3) : un bouquet l'est quand l'admin a
 * activé `sameDayDelivery`, qu'il est disponible et que l'heure limite de
 * commande du jour n'est pas passée. Seule définition de la partie horaire ;
 * la règle complète vit dans `Bouquet.deliverableToday` et dans le filtre de
 * `BouquetsService`.
 */
export const SAME_DAY_TIME_ZONE = 'Africa/Tunis';

/** Heure limite proposée tant que `SAME_DAY_CUTOFF_HOUR` n'est pas définie. */
export const DEFAULT_SAME_DAY_CUTOFF_HOUR = 14;

/**
 * Réglable par `SAME_DAY_CUTOFF_HOUR`, entier de 0 à 23 (heure de Tunis). Une
 * valeur absente ou invalide donne le défaut. 0 ferme la livraison du jour.
 */
export function sameDayCutoffHour(): number {
  const raw = process.env.SAME_DAY_CUTOFF_HOUR;
  const value = raw === undefined || raw.trim() === '' ? Number.NaN : Number(raw);
  return Number.isInteger(value) && value >= 0 && value <= 23
    ? value
    : DEFAULT_SAME_DAY_CUTOFF_HOUR;
}

const hourInTunis = new Intl.DateTimeFormat('en-GB', {
  timeZone: SAME_DAY_TIME_ZONE,
  hour: 'numeric',
  hourCycle: 'h23',
});

/** Vrai tant qu'il est avant l'heure limite à Tunis (la limite elle-même est dépassée). */
export function isBeforeSameDayCutoff(now = new Date()): boolean {
  return Number(hourInTunis.format(now)) < sameDayCutoffHour();
}
