import type { Schemas } from "@boura/api-types";
import type { Shop } from "@/types";
import { api } from "@/lib/api/axios";
import type {
  ApplyDiscountDto,
  CreateDepositDto,
  ConfirmDraftWithItemsDto,
  CreateDraftOrderDto,
  CreateOrderPaymentDto,
  CreateRefundDto,
  Refund,
  Transfer,
  CreateWalkInOrderDto,
  DailyPaymentsSummary,
  DashboardStats,
  DeliveryZone,
  Order,
  OrderFilters,
  OrderPayment,
  OrdersResponse,
  OrderStatus,
  PaginationParams,
  UpdateOrderStatusDto,
} from "@/types";

// ─── Endpoints ────────────────────────────────────────────────────────────────

const ENDPOINTS = {
  // Dashboard
  STATS: "/admin/dashboard/stats",

  // Orders
  ORDERS: "/admin/orders",
  ORDER_BY_ID: (id: string) => `/admin/orders/${id}`,
  ORDER_BY_STATUS: (id: string) => `/admin/orders/${id}/status`,
  FEATURED_ORDERS: "/admin/orders/featured",
  ORDER_DRAFT: "/admin/orders/draft",
  ORDER_DISCOUNT: (id: string) => `/admin/orders/${id}/discount`,
  ORDER_WALK_IN: "/admin/orders/walk-in",
  DAILY_PAYMENTS: "/admin/orders/daily-payments",
  CONFIRM_WITH_ITEMS: (id: string) => `/admin/orders/${id}/confirm-with-items`,
  // Payments
  PAYMENTS: (orderId: string) => `/admin/orders/${orderId}/payments`,
  DEPOSIT: (orderId: string) => `/admin/orders/${orderId}/payments/deposit`,
  REFUNDS: (orderId: string) => `/admin/orders/${orderId}/refunds`,
} as const;

// ─── Dashboard ────────────────────────────────────────────────────────────────

export const dashboardService = {
  getStats: async (): Promise<DashboardStats> => {
    const { data } = await api.get(ENDPOINTS.STATS);
    return data;
  },
};

// ─── Orders ───────────────────────────────────────────────────────────────────

export const ordersService = {
  /** Les textes à envoyer soi-même à un client sans adresse e-mail. */
  async getMessages(id: string): Promise<Schemas["OrderMessagesDto"]> {
    const { data } = await api.get<Schemas["OrderMessagesDto"]>(`/admin/orders/${id}/messages`);
    return data;
  },

  async getOrders(filters: OrderFilters = {}): Promise<OrdersResponse> {
    const params = new URLSearchParams();
    if (filters.status) params.set("status", filters.status);
    if (filters.paymentStatus) params.set("paymentStatus", filters.paymentStatus);
    if (filters.search) params.set("search", filters.search);
    if (filters.shop) params.set("shop", filters.shop);
    if (filters.refundPending) params.set("refundPending", "true");
    if (filters.toDeliver) params.set("toDeliver", "true");
    if (filters.deliveryDateFrom) params.set("deliveryDateFrom", filters.deliveryDateFrom);
    if (filters.deliveryDateTo) params.set("deliveryDateTo", filters.deliveryDateTo);
    if (filters.clientRequestId) params.set("clientRequestId", filters.clientRequestId);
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

  // Créer une commande provisoire (DRAFT)
  createDraft: async (dto: CreateDraftOrderDto): Promise<Order> => {
    const { data } = await api.post<Order>(ENDPOINTS.ORDER_DRAFT, dto);
    return data;
  },

  // Appliquer une remise sur une commande
  applyDiscount: async (id: string, dto: ApplyDiscountDto): Promise<Order> => {
    const { data } = await api.post<Order>(ENDPOINTS.ORDER_DISCOUNT(id), dto);
    return data;
  },

  // Créer une commande normal
  createWalkIn: async (dto: CreateWalkInOrderDto): Promise<Order> => {
    const { data } = await api.post<Order>(ENDPOINTS.ORDER_WALK_IN, dto);
    return data;
  },

  confirmDraftWithItems: async (orderId: string, dto: ConfirmDraftWithItemsDto): Promise<Order> => {
    const { data } = await api.post<Order>(
      ENDPOINTS.CONFIRM_WITH_ITEMS(orderId),
      dto,
    );
    return data;
  },
};


// ─── Daily Payments ───────────────────────────────────────────────────────────

export const dailyPaymentsService = {
  getSummary: async (date?: string): Promise<DailyPaymentsSummary> => {
    const params = date ? { date } : {};
    const { data } = await api.get<DailyPaymentsSummary>(ENDPOINTS.DAILY_PAYMENTS, { params });
    return data;
  },
};

// ─── Delivery Zones ───────────────────────────────────────────────────────────

export const deliveryZonesService = {
  getAll: async (): Promise<DeliveryZone[]> => {
    // Liste admin : les zones d'une boutique pas encore ouverte au public en font partie
    const { data } = await api.get<DeliveryZone[]>("/admin/delivery-zones");
    return data.filter((zone) => zone.isActive);
  },
};

// ─── Payments ─────────────────────────────────────────────────────────────────

export const orderPaymentsService = {
  // Historique des paiements d'une commande
  getByOrder: async (orderId: string): Promise<OrderPayment[]> => {
    const { data } = await api.get<OrderPayment[]>(ENDPOINTS.PAYMENTS(orderId));
    return data;
  },

  // Enregistrer un paiement (PARTIAL ou PAID)
  recordPayment: async (
    orderId: string,
    dto: CreateOrderPaymentDto,
  ): Promise<OrderPayment> => {
    const { data } = await api.post<OrderPayment>(
      ENDPOINTS.PAYMENTS(orderId),
      dto,
    );
    return data;
  },

  // Enregistrer un acompte sur commande DRAFT
  recordDeposit: async (
    orderId: string,
    dto: CreateDepositDto,
  ): Promise<OrderPayment> => {
    const { data } = await api.post<OrderPayment>(
      ENDPOINTS.DEPOSIT(orderId),
      dto,
    );
    return data;
  },
};

export const transfersService = {
  async getByOrder(orderId: string): Promise<Transfer[]> {
    const { data } = await api.get<Transfer[]>(`/admin/orders/${orderId}/transfers`);
    return data;
  },
  async collect(orderId: string, transferId: string, amount: number, shop?: Shop): Promise<Transfer> {
    const { data } = await api.post<Transfer>(`/admin/orders/${orderId}/transfers/${transferId}/collect`, { amount, shop });
    return data;
  },
  async reject(orderId: string, transferId: string, reason: string): Promise<Transfer> {
    const { data } = await api.post<Transfer>(`/admin/orders/${orderId}/transfers/${transferId}/reject`, { reason });
    return data;
  },
};

export const refundsService = {
  async getByOrder(orderId: string): Promise<Refund[]> {
    const { data } = await api.get(ENDPOINTS.REFUNDS(orderId));
    return data;
  },
  async create(orderId: string, dto: CreateRefundDto): Promise<Refund> {
    const { data } = await api.post(ENDPOINTS.REFUNDS(orderId), dto);
    return data;
  },
  async cancel(orderId: string, refundId: string, reason: string): Promise<Refund> {
    const { data } = await api.post(`${ENDPOINTS.REFUNDS(orderId)}/${refundId}/void`, { reason });
    return data;
  },
  async close(orderId: string, reason: string): Promise<void> {
    await api.post(`${ENDPOINTS.REFUNDS(orderId)}/close`, { reason });
  },
};
