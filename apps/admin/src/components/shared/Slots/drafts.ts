import { SHOP_LABELS } from "@/components/shared/ShopSelect";
import type { Shop, Slot, UpdateSlotDto } from "@/types";

// Lundi d'abord ; 0 reste dimanche pour l'API
export const WEEK = [
  [1, "Lun", "lundi"], [2, "Mar", "mardi"], [3, "Mer", "mercredi"], [4, "Jeu", "jeudi"],
  [5, "Ven", "vendredi"], [6, "Sam", "samedi"], [0, "Dim", "dimanche"],
] as const;

export const dayName = (weekday: number) => WEEK.find(([value]) => value === weekday)![2];

/** Les saisies non enregistrées, par créneau : elles survivent aux changements de jour et de vue. */
export type SlotDrafts = Record<string, UpdateSlotDto>;

/** Ne garde que ce qui diffère encore de la valeur connue. */
export function pruned(draft: UpdateSlotDto, known: object) {
  return Object.fromEntries(
    Object.entries(draft).filter(([key, value]) => value !== (known as Record<string, unknown>)[key]),
  ) as UpdateSlotDto;
}

/** Une entrée par boutique et jour de semaine qui attend un enregistrement. */
export function pendingDays(slots: readonly Slot[], drafts: SlotDrafts) {
  const groups = new Map<string, { shop: Shop; weekday: number; label: string }>();
  for (const slot of slots) {
    if (!Object.keys(pruned(drafts[slot.id] ?? {}, slot)).length) continue;
    const label = `tous les ${dayName(slot.weekday)}s à ${SHOP_LABELS[slot.shop]}`;
    groups.set(label, { shop: slot.shop, weekday: slot.weekday, label });
  }
  return [...groups.values()];
}
