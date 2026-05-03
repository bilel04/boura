import { useMutation, useQueryClient } from "@tanstack/react-query";
import type {
  CreateDraftOrderDto,
  CreateDepositDto,
  CreateOrderPaymentDto,
  UpdateOrderStatusDto,
  Order,
} from "@/types";
import { orderPaymentsService, ordersService } from "@/services/orders";

const orderKeys = {
  all: ["orders"] as const,
  list: () => [...orderKeys.all, "list"] as const,
};

// ─── Flux 1 : DRAFT ───────────────────────────────────────────────────────────

export function useCreateDraftOrder() {
  const queryClient = useQueryClient();
  return useMutation<Order, Error, CreateDraftOrderDto>({
    mutationFn: ordersService.createDraft,
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: orderKeys.list() });
    },
  });
}

export function useRecordDeposit(orderId: string) {
  return useMutation<
    Awaited<ReturnType<typeof orderPaymentsService.recordDeposit>>,
    Error,
    CreateDepositDto
  >({
    mutationFn: (dto) => orderPaymentsService.recordDeposit(orderId, dto),
  });
}

// ─── Flux 2 : Commande directe ────────────────────────────────────────────────

export function useCreateOrder() {
  const queryClient = useQueryClient();
  return useMutation<
    Order,
    Error,
    Parameters<typeof ordersService.createDraft>[0]
  >({
    // On réutilise l'endpoint orders standard (non-draft)
    mutationFn: (dto) => ordersService.createDraft(dto),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: orderKeys.list() });
    },
  });
}

export function useConfirmOrder() {
  return useMutation<Order, Error, UpdateOrderStatusDto & { orderId: string }>({
    mutationFn: ({ orderId, ...dto }) =>
      ordersService.updateOrderStatus(orderId, dto),
  });
}

export function useRecordPayment() {
  return useMutation<
    Awaited<ReturnType<typeof orderPaymentsService.recordPayment>>,
    Error,
    CreateOrderPaymentDto & { orderId: string }
  >({
    mutationFn: ({ orderId, ...dto }) =>
      orderPaymentsService.recordPayment(orderId, dto),
  });
}

export function useCreateWalkInOrder() {
  const queryClient = useQueryClient();
  return useMutation<Order, Error, any>({
    mutationFn: (dto) => ordersService.createWalkIn(dto),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: orderKeys.list() });
    },
  });
}

export function useConfirmDraftWithItems(orderId: string) {
  const queryClient = useQueryClient();
  return useMutation<Order, Error, any>({
    mutationFn: (dto) => ordersService.confirmDraftWithItems(orderId, dto),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: orderKeys.list() });
      queryClient.invalidateQueries({ queryKey: ["orders", "detail", orderId] });
    },
  });
}
