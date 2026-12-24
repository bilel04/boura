import type { Schemas } from "@boura/api-types";
import { get } from "@/lib/api/client";
import type { DeliveryType } from "@/lib/api/types";
import { useQuery } from "@tanstack/react-query";

export type AvailableSlot = Schemas["AvailableSlotDto"];

/**
 * Créneaux d'une date (AAAA-MM-JJ) pour ce panier : le nombre de bouquets donne
 * les places, les bouquets disent si aujourd'hui est possible, la zone la boutique.
 */
export function useSlots(date: string, type: DeliveryType, quantity: number, bouquetIds: string[], zoneName?: string) {
  // Livraison : la zone désigne la boutique, donc les créneaux proposés
  const zone = zoneName || undefined;
  const bouquets = [...new Set(bouquetIds)].sort().join(",");
  return useQuery<AvailableSlot[]>({
    queryKey: ["slots", date, type, quantity, bouquets, zone],
    queryFn: () =>
      get<AvailableSlot[]>("/slots", {
        params: { from: date, to: date, type, quantity, bouquets: bouquets || undefined, zone },
      }),
    enabled: Boolean(date) && quantity > 0,
    staleTime: 0,
  });
}
