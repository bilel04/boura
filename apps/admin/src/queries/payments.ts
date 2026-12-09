import { orderPaymentsService, ordersService } from "@/services/orders";
import type { ApplyDiscountDto, CreateDepositDto, CreateOrderPaymentDto, Order, OrderPayment } from "@/types";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { dashboardKeys, orderKeys } from "./orders";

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
      queryClient.invalidateQueries({ queryKey: [...dashboardKeys.all, "daily-payments"] });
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
      queryClient.invalidateQueries({ queryKey: [...dashboardKeys.all, "daily-payments"] });
    },
  });
}

export function useApplyDiscount(orderId: string) {
  const queryClient = useQueryClient();
  return useMutation<Order, Error, ApplyDiscountDto>({
    mutationFn: (dto) => ordersService.applyDiscount(orderId, dto),
    onSettled: () => {
      queryClient.invalidateQueries({ queryKey: orderKeys.all });
      queryClient.invalidateQueries({ queryKey: [...dashboardKeys.all, "daily-payments"] });
    },
  });
}
