import { deliveryZonesService } from "@/services/orders";
import { useQuery } from "@tanstack/react-query";

export const deliveryZoneKeys = {
  all: ["delivery-zones"] as const,
};

export function useDeliveryZones() {
  return useQuery({
    queryKey: deliveryZoneKeys.all,
    queryFn: deliveryZonesService.getAll,
    staleTime: 5 * 60 * 1000, // zones ne changent pas souvent
  });
}
