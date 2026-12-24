import type { Schemas } from "@boura/api-types";
import { get } from "@/lib/api/client";
import { giftDelivery, type Draft } from "@/lib/checkout/draft";
import { useQuery } from "@tanstack/react-query";

export type AvailableSlot = Schemas["AvailableSlotDto"];

/**
 * Créneaux d'une période (AAAA-MM-JJ) pour ce panier : le nombre de bouquets donne
 * les places, les bouquets disent si aujourd'hui est possible, la zone ou la
 * boutique de retrait disent quel atelier.
 */
export function useOpenSlots(draft: Draft, from: string, to: string, quantity: number, bouquetIds: string[]) {
  const bouquets = [...new Set(bouquetIds)].sort().join(",") || undefined;
  const type = draft.deliveryType;
  const zone = type === "LIVRAISON" ? draft.deliveryZone || undefined : undefined;
  const shop = type === "MAGASIN" ? draft.shop : undefined;
  const prepaid = giftDelivery(draft) ? "true" : undefined;
  return useQuery<AvailableSlot[]>({
    queryKey: ["slots", from, to, type, quantity, bouquets, zone, shop, prepaid],
    queryFn: () => get<AvailableSlot[]>("/slots", { params: { from, to, type, quantity, bouquets, zone, shop, prepaid } }),
    enabled: Boolean(from) && quantity > 0,
    staleTime: 0,
  });
}
