import { useQuery } from '@tanstack/react-query';
import { apiClient } from '@/lib/api/client';

export interface DeliveryZone {
  id: string;
  name: string;
  price: number;
  description: string;
  isActive: boolean;
}

/**
 * Hook pour récupérer les zones de livraison actives
 */
export function useDeliveryZones() {
  return useQuery<DeliveryZone[]>({
    queryKey: ['delivery-zones'],
    queryFn: async () => {
      const response = await apiClient.get<DeliveryZone[]>('/delivery-zones');
      return response.data;
    },
    staleTime: 1000 * 60 * 10, // 10 minutes (les zones changent rarement)
  });
}

/**
 * Helper pour trouver une zone par nom
 */
export function findZoneByName(zones: DeliveryZone[] | undefined, name: string): DeliveryZone | undefined {
  return zones?.find((zone) => zone.name === name);
}

/**
 * Helper pour calculer le prix de livraison
 */
export function getDeliveryPrice(zones: DeliveryZone[] | undefined, zoneName: string | undefined): number {
  if (!zoneName || !zones) return 0;
  const zone = findZoneByName(zones, zoneName);
  return zone ? Number(zone.price) : 0;
}