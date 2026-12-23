import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { slotsService, zonesService } from "@/services/slots";
import { deliveryZoneKeys } from "./delivery-zones";

export const slotKeys = {
  all: ["slots"] as const,
  calendar: (from: string, to: string) => ["slots", "calendar", from, to] as const,
  zones: ["admin-delivery-zones"] as const,
};

export const useSlots = () => useQuery({ queryKey: slotKeys.all, queryFn: slotsService.list });

/** Les places prises changent à chaque commande : rien n'est gardé. */
export const useSlotCalendar = (date: string) =>
  useQuery({
    queryKey: slotKeys.calendar(date, date),
    queryFn: () => slotsService.calendar(date, date),
    enabled: Boolean(date),
    staleTime: 0,
  });

export const useZones = () => useQuery({ queryKey: slotKeys.zones, queryFn: zonesService.list });

/** Une écriture, puis tout ce qui montre des créneaux ou des zones se relit. */
export function useCatalogMutation<TVariables, TResult>(mutationFn: (variables: TVariables) => Promise<TResult>) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn,
    onSettled: () => {
      for (const queryKey of [slotKeys.all, slotKeys.zones, deliveryZoneKeys.all]) {
        void queryClient.invalidateQueries({ queryKey });
      }
    },
  });
}
