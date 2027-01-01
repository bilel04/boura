import type { Shop } from "@/types";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { slotsService, zonesService } from "@/services/slots";
import { deliveryZoneKeys } from "./delivery-zones";

export const slotKeys = {
  all: ["slots"] as const,
  calendar: (date: string, shop: Shop) => ["slots", "calendar", date, shop] as const,
  zones: ["admin-delivery-zones"] as const,
  dayOrders: (date: string, shop?: Shop) => ["slots", "day-orders", date, shop ?? "both"] as const,
};

export const useSlots = () => useQuery({ queryKey: slotKeys.all, queryFn: slotsService.list });

/** Les places prises changent à chaque commande : rien n'est gardé. */
export const useSlotCalendar = (date: string, shop: Shop) =>
  useQuery({
    queryKey: slotKeys.calendar(date, shop),
    queryFn: () => slotsService.calendar(date, date, shop),
    enabled: Boolean(date),
    staleTime: 0,
  });

export const useDayOrders = (date: string, shop?: Shop) =>
  useQuery({
    queryKey: slotKeys.dayOrders(date, shop),
    queryFn: () => slotsService.dayOrders(date, shop),
    staleTime: 0,
  });

export const useZones = () => useQuery({ queryKey: slotKeys.zones, queryFn: zonesService.list });

/** Une écriture, puis tout ce qui montre des créneaux ou des zones se relit. */
export function useCatalogMutation<TVariables, TResult>(
  mutationFn: (variables: TVariables) => Promise<TResult>,
  // Ici plutôt qu'à l'appel de `mutate` : ces messages partent même si l'écran a changé
  // `networkMode: "always"` : hors ligne, l'envoi échoue au lieu de partir seul plus tard
  callbacks?: { networkMode?: "always"; mutationKey?: readonly unknown[]; onSuccess?: (result: TResult, variables: TVariables) => void; onError?: (error: Error, variables: TVariables) => void },
) {
  const queryClient = useQueryClient();
  return useMutation({
    ...callbacks,
    mutationFn,
    onSettled: (_result, error) => {
      const reread = Promise.all(
        [slotKeys.all, slotKeys.zones, deliveryZoneKeys.all].map((queryKey) => queryClient.invalidateQueries({ queryKey })),
      );
      // Attendue après un succès : un second appui ne part pas d'une valeur périmée.
      // Un refus, lui, s'affiche sans attendre
      return error ? undefined : reread;
    },
  });
}
