import type { Schemas } from "@boura/api-types";
import { get } from "@/lib/api/client";
import { useQuery } from "@tanstack/react-query";

export type PaymentOptions = Schemas["PaymentOptionsDto"];

/** Moyens ouverts et, avec un créneau, l'échéance calculée par l'API. */
export function usePaymentOptions(date = "", slotId = "", { enabled = true, staleTime = 0 } = {}) {
  const params = date && slotId ? { date, slotId } : undefined;
  return useQuery<PaymentOptions>({
    queryKey: ["payment-options", params],
    queryFn: () => get<PaymentOptions>("/payment-options", { params }),
    enabled,
    staleTime,
  });
}
