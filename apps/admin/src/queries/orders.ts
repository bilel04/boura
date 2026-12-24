import { dailyPaymentsService, dashboardService, ordersService } from "@/services/orders";
import type {
  DailyPaymentsSummary,
  Order,
  OrderFilters,
  OrderStatus,
  OrdersResponse,
  PaginationParams,
  UpdateOrderStatusDto,
} from "@/types";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";

// ─── Query Keys ──────────────────────────────────────────────────────────────

export const dashboardKeys = {
  all: ["dashboard"] as const,
  stats: () => [...dashboardKeys.all, "stats"] as const,
  dailyPayments: (date?: string) => [...dashboardKeys.all, "daily-payments", date] as const,
};

export const refundKeys = {
  byOrder: (orderId: string) => ["refunds", orderId] as const,
};

export const orderKeys = {
  all: ["orders"] as const,
  list: (filters: OrderFilters) => [...orderKeys.all, "list", filters] as const,
  oldList: (params?: PaginationParams & { status?: OrderStatus }) =>
    [...orderKeys.all, "list", params] as const,
  detail: (id: string) => [...orderKeys.all, "detail", id] as const,
};

// ─── Dashboard ───────────────────────────────────────────────────────────────

export function useDashboardStats() {
  return useQuery({
    queryKey: dashboardKeys.stats(),
    queryFn: dashboardService.getStats,
    staleTime: 30_000,
  });
}

export function useDailyPayments(date?: string, enabled = true, refetchInterval?: number) {
  return useQuery<DailyPaymentsSummary>({
    queryKey: dashboardKeys.dailyPayments(date),
    queryFn: () => dailyPaymentsService.getSummary(date),
    enabled,
    refetchInterval,
  });
}

// ─── Orders ──────────────────────────────────────────────────────────────────

export function useAllOrders(filters: OrderFilters = {}) {
  return useQuery({
    queryKey: orderKeys.list(filters),
    queryFn: () => ordersService.getOrders(filters),
  });
}

export function useOrders(
  params?: PaginationParams & { status?: OrderStatus },
) {
  return useQuery<OrdersResponse>({
    queryKey: orderKeys.oldList(params),
    queryFn: () => ordersService.getAll(params),
  });
}

export function useOrder(id: string) {
  return useQuery<Order>({
    queryKey: orderKeys.detail(id),
    queryFn: () => ordersService.getById(id),
    enabled: !!id,
  });
}

export function useUpdateOrderStatus(orderId: string) {
  const queryClient = useQueryClient();
  return useMutation<
    Awaited<ReturnType<typeof ordersService.updateOrderStatus>>,
    Error,
    UpdateOrderStatusDto
  >({
    mutationFn: (dto) => ordersService.updateOrderStatus(orderId, dto),
    onSuccess: (updatedOrder) => {
      // Update detail cache
      queryClient.setQueryData(orderKeys.detail(orderId), updatedOrder);
      // Invalidate list to reflect new status
      queryClient.invalidateQueries({ queryKey: orderKeys.all });
      queryClient.invalidateQueries({ queryKey: dashboardKeys.all });
      // « Rendu maintenant » vient d'écrire un remboursement
      queryClient.invalidateQueries({ queryKey: refundKeys.byOrder(orderId) });
    },
    // Refus : la fiche a pu changer (encaissement d'un collègue)
    onError: () => {
      queryClient.invalidateQueries({ queryKey: orderKeys.detail(orderId) });
    },
  });
}
