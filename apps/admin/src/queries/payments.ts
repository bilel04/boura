import type { Shop } from "@/types";
import { orderPaymentsService, ordersService, refundsService, transfersService } from "@/services/orders";
import type { ApplyDiscountDto, CreateDepositDto, CreateOrderPaymentDto, CreateRefundDto, Order, OrderPayment, Refund, Transfer } from "@/types";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { dashboardKeys, orderKeys, refundKeys } from "./orders";

export const paymentKeys = {
  all: ["payments"] as const,
  byOrder: (orderId: string) => [...paymentKeys.all, orderId] as const,
};

export function useOrderPayments(orderId: string) {
  return useQuery<OrderPayment[]>({
    queryKey: paymentKeys.byOrder(orderId),
    queryFn: () => orderPaymentsService.getByOrder(orderId),
    enabled: !!orderId,
  });
}

export function useRecordPayment(orderId: string) {
  const queryClient = useQueryClient();
  return useMutation<OrderPayment, Error, CreateOrderPaymentDto>({
    mutationFn: (dto) => orderPaymentsService.recordPayment(orderId, dto),
    onSettled: () => {
      queryClient.invalidateQueries({ queryKey: paymentKeys.byOrder(orderId) });
      queryClient.invalidateQueries({ queryKey: orderKeys.all });
      queryClient.invalidateQueries({ queryKey: dashboardKeys.all });
    },
  });
}

export function useRecordDeposit(orderId: string) {
  const queryClient = useQueryClient();
  return useMutation<OrderPayment, Error, CreateDepositDto>({
    mutationFn: (dto) => orderPaymentsService.recordDeposit(orderId, dto),
    onSettled: () => {
      queryClient.invalidateQueries({ queryKey: paymentKeys.byOrder(orderId) });
      queryClient.invalidateQueries({ queryKey: orderKeys.all });
      queryClient.invalidateQueries({ queryKey: dashboardKeys.all });
    },
  });
}

export function useApplyDiscount(orderId: string) {
  const queryClient = useQueryClient();
  return useMutation<Order, Error, ApplyDiscountDto>({
    mutationFn: (dto) => ordersService.applyDiscount(orderId, dto),
    onSettled: () => {
      queryClient.invalidateQueries({ queryKey: orderKeys.all });
      queryClient.invalidateQueries({ queryKey: dashboardKeys.all });
    },
  });
}

export function useOrderRefunds(orderId: string) {
  return useQuery<Refund[]>({
    queryKey: refundKeys.byOrder(orderId),
    queryFn: () => refundsService.getByOrder(orderId),
    enabled: !!orderId,
  });
}

/** Un remboursement change la fiche, les listes, la caisse et le tableau de bord. */
function useRefreshAfterRefund(orderId: string) {
  const queryClient = useQueryClient();
  return () => {
    queryClient.invalidateQueries({ queryKey: refundKeys.byOrder(orderId) });
    queryClient.invalidateQueries({ queryKey: orderKeys.all });
    queryClient.invalidateQueries({ queryKey: dashboardKeys.all });
  };
}

export function useRefund(orderId: string) {
  const refresh = useRefreshAfterRefund(orderId);
  return useMutation<Refund, Error, CreateRefundDto>({
    mutationFn: (dto) => refundsService.create(orderId, dto),
    onSettled: refresh,
  });
}

export function useCancelRefund(orderId: string) {
  const refresh = useRefreshAfterRefund(orderId);
  return useMutation<Refund, Error, { refundId: string; reason: string }>({
    mutationFn: ({ refundId, reason }) => refundsService.cancel(orderId, refundId, reason),
    onSettled: refresh,
  });
}

export function useCloseRefund(orderId: string) {
  const refresh = useRefreshAfterRefund(orderId);
  return useMutation<void, Error, string>({
    mutationFn: (reason) => refundsService.close(orderId, reason),
    onSettled: refresh,
  });
}

export function useOrderTransfers(orderId: string, enabled: boolean) {
  return useQuery<Transfer[]>({
    queryKey: ["transfers", orderId],
    queryFn: () => transfersService.getByOrder(orderId),
    enabled,
  });
}

/** Retirer ou refuser un mandat change la fiche, les reçus, les listes et le tableau de bord. */
export function useHandleTransfer(orderId: string) {
  const queryClient = useQueryClient();
  return useMutation<Transfer, Error, { transferId: string; amount?: number; shop?: Shop; reason?: string }>({
    mutationFn: ({ transferId, amount, shop, reason }) =>
      reason === undefined
        ? transfersService.collect(orderId, transferId, amount ?? 0, shop)
        : transfersService.reject(orderId, transferId, reason),
    onSettled: () => {
      queryClient.invalidateQueries({ queryKey: ["transfers", orderId] });
      queryClient.invalidateQueries({ queryKey: paymentKeys.byOrder(orderId) });
      queryClient.invalidateQueries({ queryKey: orderKeys.all });
      queryClient.invalidateQueries({ queryKey: dashboardKeys.all });
    },
  });
}
