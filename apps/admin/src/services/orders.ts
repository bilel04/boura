import { api } from "@/lib/api/axios";
import type {
  DashboardStats,
  Order,
  OrderFilters,
  OrderStatus,
  OrdersResponse,
  PaginationParams,
  UpdateOrderStatusDto,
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
  async getOrders(filters: OrderFilters = {}): Promise<OrdersResponse> {
    const params = new URLSearchParams();
    if (filters.status) params.set("status", filters.status);
    if (filters.search) params.set("search", filters.search);
    if (filters.page) params.set("page", String(filters.page));
    if (filters.limit) params.set("limit", String(filters.limit ?? 10));

    const { data } = await api.get<OrdersResponse>(
      `/admin/orders?${params.toString()}`,
    );
    return data;
  },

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

  updateOrderStatus: async (
    orderId: string,
    dto: UpdateOrderStatusDto,
  ): Promise<Order> => {
    const { data } = await api.patch(ENDPOINTS.ORDER_BY_STATUS(orderId), dto);
    return data;
  },
};
