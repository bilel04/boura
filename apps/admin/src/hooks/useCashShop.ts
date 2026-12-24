import type { Shop } from "@/types";
import { useState } from "react";

const KEY = "boura.cashShop";

/** La caisse de ce poste : on vend toujours au même comptoir, le choix est retenu. */
export function useCashShop() {
  const [shop, setShop] = useState<Shop>(() =>
    typeof window !== "undefined" && window.localStorage.getItem(KEY) === "HOUMT_SOUK" ? "HOUMT_SOUK" : "MIDOUN",
  );
  return [shop, (next: Shop) => {
    window.localStorage.setItem(KEY, next);
    setShop(next);
  }] as const;
}
