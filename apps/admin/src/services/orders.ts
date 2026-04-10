import { api } from "@/lib/api/axios";
import type {
  DashboardStats,
  Order,
  OrderStatus,
  OrdersResponse,
  PaginationParams,
} from "@/types";

const ENDPOINTS = {
  ORDERS: "/admin/orders",
  STATS: "/admin/dashboard/stats",
  ORDER_BY_ID: (id: string) => `/admin/orders/${id}`,
  ORDER_BY_STATUS: (id: string) => `/admin/orders/${id}/status`,
  FEATURED_ORDERS: "/admin/orders/featured",
};

export const dashboardService = {
  getStats: async (): Promise<DashboardStats> => {
    const { data } = await api.get(ENDPOINTS.STATS);
    return data;
  },
};

export const ordersService = {
  getAll: async (
    params?: PaginationParams & { status?: OrderStatus },
  ): Promise<OrdersResponse> => {
    const { data } = await api.get(ENDPOINTS.ORDERS, { params });
    return data;
  },

  getById: async (id: string): Promise<Order> => {
    const { data } = await api.get(ENDPOINTS.ORDER_BY_ID(id));
    return data;
  },

  updateStatus: async (
    orderId: string,
    status: OrderStatus,
    reason?: string,
  ): Promise<Order> => {
    const { data } = await api.patch(ENDPOINTS.ORDER_BY_STATUS(orderId), {
      status,
      reason,
    });
    return data;
  },
};
