import { SHOP_TIME_ZONE } from '../common/shop-day';

/**
 * « Livrable aujourd'hui » (décisions D2, D3) : un bouquet l'est quand l'admin a
 * activé `sameDayDelivery`, qu'il est disponible et que l'heure limite de
 * commande du jour n'est pas passée. Seule définition de la partie horaire ;
 * la règle complète vit dans `Bouquet.deliverableToday` et dans le filtre de
 * `BouquetsService`. L'heure limite se règle depuis l'admin (réglage
 * `sameDayCutoffHour`, voir `SettingsService`).
 */
export const SAME_DAY_TIME_ZONE = SHOP_TIME_ZONE;

/** Heure limite proposée tant que le réglage `sameDayCutoffHour` n'est pas défini. */
export const DEFAULT_SAME_DAY_CUTOFF_HOUR = 14;

const hourInTunis = new Intl.DateTimeFormat('en-GB', {
  timeZone: SAME_DAY_TIME_ZONE,
  hour: 'numeric',
  hourCycle: 'h23',
});

/**
 * Vrai tant qu'il est avant `cutoffHour` (entier de 0 à 23, heure de Tunis) ; la
 * limite elle-même est dépassée. 0 ferme la livraison du jour.
 */
export function isBeforeSameDayCutoff(cutoffHour: number, now = new Date()): boolean {
  return Number(hourInTunis.format(now)) < cutoffHour;
}
