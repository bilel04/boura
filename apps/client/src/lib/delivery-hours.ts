import type { Schemas } from "@boura/api-types";
import { formatHour } from "@/lib/format";

const DAYS = ["dimanche", "lundi", "mardi", "mercredi", "jeudi", "vendredi", "samedi"];

const capitalize = (text: string) => text.charAt(0).toUpperCase() + text.slice(1);

function daysLabel(days: number[]) {
  if (days.length === 7) return "Tous les jours";
  const [first, last] = [DAYS[days[0]], DAYS[days[days.length - 1]]];
  if (days.length === 1) return capitalize(first);
  if (days.length === 2) return capitalize(`${first} et ${last}`);
  return `Du ${first} au ${last}`;
}

/** Les heures de livraison, jours voisins identiques regroupés, lundi d'abord. */
export function deliveryHours(slots: Schemas["WeekSlotDto"][]) {
  const groups: { days: number[]; hours: string }[] = [];
  let previous = "";
  for (const weekday of [1, 2, 3, 4, 5, 6, 0]) {
    const hours = [
      ...new Set(
        slots
          .filter((slot) => slot.weekday === weekday && slot.allowsDelivery)
          .sort((a, b) => a.startTime.localeCompare(b.startTime))
          // Les deux boutiques peuvent avoir le même créneau : une seule fois
          .map((slot) => `${formatHour(slot.startTime)} – ${formatHour(slot.endTime)}`),
      ),
    ].join(", ");
    if (hours && hours === previous) groups[groups.length - 1].days.push(weekday);
    else if (hours) groups.push({ days: [weekday], hours });
    previous = hours;
  }
  return groups.map(({ days, hours }) => ({ days: daysLabel(days), hours }));
}

/** Les créneaux de livraison du jour à Tunis ; vide quand aucun n'est connu. */
export function todayDeliveryHours(slots: Schemas["WeekSlotDto"][], now: number) {
  const name = new Intl.DateTimeFormat("fr-FR", { timeZone: "Africa/Tunis", weekday: "long" }).format(now);
  const today = slots.filter((slot) => slot.weekday === DAYS.indexOf(name));
  // Ramenés au même jour, le regroupement sert aussi pour un seul
  return deliveryHours(today)[0]?.hours ?? "";
}
