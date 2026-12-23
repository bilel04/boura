import type { Schemas } from "@boura/api-types";
import { get } from "@/lib/api/client";
import type { DeliveryType } from "@/lib/api/types";
import { useQuery } from "@tanstack/react-query";

export type AvailableSlot = Schemas["AvailableSlotDto"];

/**
 * Créneaux d'une date (AAAA-MM-JJ) pour ce panier : le nombre de bouquets donne
 * les places, les bouquets disent si aujourd'hui est possible.
 */
export function useSlots(date: string, type: DeliveryType, quantity: number, bouquetIds: string[]) {
  const bouquets = [...new Set(bouquetIds)].sort().join(",");
  return useQuery<AvailableSlot[]>({
    queryKey: ["slots", date, type, quantity, bouquets],
    queryFn: () =>
      get<AvailableSlot[]>("/slots", {
        params: { from: date, to: date, type, quantity, bouquets: bouquets || undefined },
      }),
    enabled: Boolean(date) && quantity > 0,
    staleTime: 0,
  });
}
