import type { Schemas } from "@boura/api-types";
import { get, post } from "@/lib/api/client";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";

export type PaymentInfo = Schemas["OrderPaymentInfoDto"];
type Transfer = Schemas["DeclareTransferDto"];

const path = (orderNumber: string) => `/orders/number/${orderNumber}`;

/** Ce qu'il reste à payer et à qui : lisible seulement avec le jeton de suivi. */
export function usePaymentInfo(orderNumber: string, token: string, enabled: boolean) {
  return useQuery<PaymentInfo>({
    queryKey: ["payment-info", orderNumber, token],
    queryFn: () => get<PaymentInfo>(`${path(orderNumber)}/payment`, { headers: { "X-Tracking-Token": token } }),
    enabled,
    retry: false,
  });
}

export function useDeclareTransfer(orderNumber: string) {
  const client = useQueryClient();
  return useMutation({
    mutationFn: (transfer: Transfer) => post<void, Transfer>(`${path(orderNumber)}/transfer`, transfer),
    onSuccess: () => client.invalidateQueries({ queryKey: ["payment-info", orderNumber] }),
  });
}
