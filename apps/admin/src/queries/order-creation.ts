import { useMutation, useQueryClient } from "@tanstack/react-query";
import type {
  ConfirmDraftWithItemsDto,
  CreateDraftOrderDto,
  CreateDepositDto,
  CreateOrderPaymentDto,
  CreateWalkInOrderDto,
  UpdateOrderStatusDto,
  Order,
} from "@/types";
import { orderPaymentsService, ordersService } from "@/services/orders";
import { dashboardKeys, orderKeys } from "./orders";
import { paymentKeys } from "./payments";

// ─── Flux 1 : DRAFT ───────────────────────────────────────────────────────────

export function useCreateDraftOrder() {
  const queryClient = useQueryClient();
  return useMutation<Order, Error, CreateDraftOrderDto>({
    mutationFn: ordersService.createDraft,
    onSettled: () => {
      queryClient.invalidateQueries({ queryKey: [...orderKeys.all, "list"] });
      queryClient.invalidateQueries({ queryKey: dashboardKeys.all });
    },
  });
}

export function useReservationDeposit() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ orderId, dto }: { orderId: string; dto: CreateDepositDto }) =>
      orderPaymentsService.recordDeposit(orderId, dto),
    onSettled: () => {
      queryClient.invalidateQueries({ queryKey: dashboardKeys.all });
    },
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
      queryClient.invalidateQueries({ queryKey: [...orderKeys.all, "list"] });
      queryClient.invalidateQueries({ queryKey: dashboardKeys.all });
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
  return useMutation<Order, Error, CreateWalkInOrderDto>({
    mutationFn: (dto) => ordersService.createWalkIn(dto),
    onSettled: () => {
      queryClient.invalidateQueries({ queryKey: [...orderKeys.all, "list"] });
      queryClient.invalidateQueries({ queryKey: dashboardKeys.all });
    },
  });
}

export function useConfirmDraftWithItems(orderId: string) {
  const queryClient = useQueryClient();
  return useMutation<Order, Error, ConfirmDraftWithItemsDto>({
    mutationFn: (dto) => ordersService.confirmDraftWithItems(orderId, dto),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: [...orderKeys.all, "list"] });
      queryClient.invalidateQueries({ queryKey: dashboardKeys.all });
      queryClient.invalidateQueries({ queryKey: orderKeys.detail(orderId) });
      queryClient.invalidateQueries({ queryKey: paymentKeys.byOrder(orderId) });
    },
  });
}
