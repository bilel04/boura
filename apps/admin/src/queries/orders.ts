import { dashboardService, ordersService } from "@/services/orders";
import type {
  Order,
  OrderStatus,
  OrdersResponse,
  PaginationParams,
} from "@/types";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";

// ─── Query Keys ──────────────────────────────────────────────────────────────

export const dashboardKeys = {
  all: ["dashboard"] as const,
  stats: () => [...dashboardKeys.all, "stats"] as const,
};

export const orderKeys = {
  all: ["orders"] as const,
  list: (params?: PaginationParams & { status?: OrderStatus }) =>
    [...orderKeys.all, "list", params] as const,
  detail: (id: string) => [...orderKeys.all, "detail", id] as const,
};

// ─── Dashboard ───────────────────────────────────────────────────────────────

export function useDashboardStats() {
  return useQuery({
    queryKey: dashboardKeys.stats(),
    queryFn: dashboardService.getStats,
    staleTime: 5 * 60 * 1000, // 5 minutes
  });
}

// ─── Orders ──────────────────────────────────────────────────────────────────

export function useOrders(
  params?: PaginationParams & { status?: OrderStatus },
) {
  return useQuery<OrdersResponse>({
    queryKey: orderKeys.list(params),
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

export function useUpdateOrderStatus() {
  const queryClient = useQueryClient();

  return useMutation<
    Order,
    Error,
    { orderId: string; status: OrderStatus; reason?: string }
  >({
    mutationFn: ({ orderId, status, reason }) =>
      ordersService.updateStatus(orderId, status, reason),
    onSuccess: (updatedOrder) => {
      queryClient.setQueryData(orderKeys.detail(updatedOrder.id), updatedOrder);
      queryClient.invalidateQueries({ queryKey: orderKeys.list() });
      queryClient.invalidateQueries({ queryKey: dashboardKeys.stats() });
    },
  });
}
