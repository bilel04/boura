import { orderPaymentsService, ordersService } from "@/services/orders";
import type { ApplyDiscountDto, CreateDepositDto, CreateOrderPaymentDto, Order, OrderPayment } from "@/types";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";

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
    onSuccess: () => {
      // Rafraîchit les paiements + le détail commande (paid_amount, payment_status)
      queryClient.invalidateQueries({ queryKey: paymentKeys.byOrder(orderId) });
      queryClient.invalidateQueries({ queryKey: ["order", orderId] });
    },
  });
}

export function useRecordDeposit(orderId: string) {
  const queryClient = useQueryClient();
  return useMutation<OrderPayment, Error, CreateDepositDto>({
    mutationFn: (dto) => orderPaymentsService.recordDeposit(orderId, dto),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: paymentKeys.byOrder(orderId) });
      queryClient.invalidateQueries({ queryKey: ["order", orderId] });
    },
  });
}

export function useApplyDiscount(orderId: string) {
  const queryClient = useQueryClient();
  return useMutation<Order, Error, ApplyDiscountDto>({
    mutationFn: (dto) => ordersService.applyDiscount(orderId, dto),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["order", orderId] });
    },
  });
}
