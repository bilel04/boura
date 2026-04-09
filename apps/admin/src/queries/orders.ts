import { api } from "@/lib/api/axios";
import type {
  DashboardStats,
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
  return useQuery<DashboardStats>({
    queryKey: dashboardKeys.stats(),
    queryFn: async () => {
      const { data } = await api.get("/admin/dashboard/stats");
      return data;
    },
    refetchInterval: 30_000, // polling toutes les 30s
    staleTime: 20_000,
  });
}

// ─── Orders ──────────────────────────────────────────────────────────────────

export function useOrders(
  params?: PaginationParams & { status?: OrderStatus },
) {
  return useQuery<OrdersResponse>({
    queryKey: orderKeys.list(params),
    queryFn: async () => {
      const { data } = await api.get("/admin/orders", { params });
      return data;
    },
  });
}

export function useOrder(id: string) {
  return useQuery<Order>({
    queryKey: orderKeys.detail(id),
    queryFn: async () => {
      const { data } = await api.get(`/admin/orders/${id}`);
      return data;
    },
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
    mutationFn: async ({ orderId, status, reason }) => {
      const { data } = await api.patch(`/admin/orders/${orderId}/status`, {
        status,
        reason,
      });
      return data;
    },
    onSuccess: (updatedOrder) => {
      // Update detail cache
      queryClient.setQueryData(orderKeys.detail(updatedOrder.id), updatedOrder);
      // Invalidate list + dashboard stats
      queryClient.invalidateQueries({ queryKey: orderKeys.list() });
      queryClient.invalidateQueries({ queryKey: dashboardKeys.stats() });
    },
  });
}
