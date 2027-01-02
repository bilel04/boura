import { shopPhonesService } from "@/services/shop-phones";
import type { Shop } from "@/types";
import { useQuery } from "@tanstack/react-query";
import { useState } from "react";

const KEY = "boura.shopPhones";

function saved(): Partial<Record<Shop, string>> {
  try {
    return JSON.parse(window.localStorage.getItem(KEY) ?? "{}") as Partial<Record<Shop, string>>;
  } catch {
    return {};
  }
}

/** Lus dès l'ouverture et gardés sur le téléphone : on appelle aussi quand le réseau des données manque. */
export function useShopPhones() {
  const [kept] = useState(saved);
  const phones = useQuery({
    queryKey: ["shop-phones"],
    queryFn: async () => {
      const read = await shopPhonesService.get();
      try {
        window.localStorage.setItem(KEY, JSON.stringify(read));
      } catch {
        // Sans stockage, le numéro reste en mémoire
      }
      return read;
    },
    staleTime: 3_600_000,
  });
  return phones.data ?? kept;
}
