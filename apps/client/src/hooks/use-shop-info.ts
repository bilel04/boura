import { get } from "@/lib/api/client";
import { SITE, type ShopInfo } from "@/lib/site";
import { useQuery } from "@tanstack/react-query";

/**
 * Coordonnées de la boutique. Les valeurs par défaut s'affichent tout de suite
 * et sont remplacées par celles de l'admin ; si l'API échoue, elles restent.
 */
export function useShopInfo(): ShopInfo {
  const { data } = useQuery({
    queryKey: ["shop-info"],
    queryFn: () => get<ShopInfo>("/shop-info"),
    staleTime: 5 * 60 * 1000,
    placeholderData: SITE,
  });
  return data ?? SITE;
}
