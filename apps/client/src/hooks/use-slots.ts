import type { Schemas } from "@boura/api-types";
import { get } from "@/lib/api/client";
import type { DeliveryType } from "@/lib/api/types";
import { useQuery } from "@tanstack/react-query";

export type AvailableSlot = Schemas["AvailableSlotDto"];

/** Créneaux d'une date (AAAA-MM-JJ) pour ce nombre de bouquets. */
export function useSlots(date: string, type: DeliveryType, quantity: number) {
  return useQuery<AvailableSlot[]>({
    queryKey: ["slots", date, type, quantity],
    queryFn: () =>
      get<AvailableSlot[]>("/slots", { params: { from: date, to: date, type, quantity } }),
    enabled: Boolean(date) && quantity > 0,
    staleTime: 0,
  });
}
