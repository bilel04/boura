export interface User {
  id: string;
  email: string;
  firstName: string;
  lastName: string;
  role: "admin" | "user";
}

export interface AuthResponse {
  user: User;
  accessToken: string;
}

export interface ApiError {
  statusCode: number;
  message: string | string[];
  error: string;
}

// ─── Orders ─────────────────────────────────────────────────────────────────

export interface Order {
  id: string;
  orderNumber: string;

  // Client
  customerName: string;
  customerEmail: string;
  customerPhone: string;

  // Livraison
  deliveryType: DeliveryType;
  deliveryAddress?: string;
  deliveryDate: string;
  deliveryTime?: string;
  deliveryNotes?: string;
  deliveryZone?: string;
  deliveryPrice?: number; // fee of delivery

  // Montants
  totalAmount: number; // prix original — ne change jamais
  discountAmount: number; // remise sur la commande en TND
  discountNotes?: string; // raison de la remise
  finalAmount: number; // totalAmount - discountAmount - remises paiements
  paidAmount: number; // cumul des versements reçus
  depositAmount: number; // acompte encaissé sur commande DRAFT

  // Statuts
  status: OrderStatus;
  paymentStatus: PaymentStatus;

  // Origine
  orderSource: OrderSource;
  createdBy?: string | null; // UUID admin — null si commande client

  // Relations
  items?: OrderItem[];
  payments?: OrderPayment[];

  // Méta
  notes?: string;
  createdAt: string;
  updatedAt: string;

  statusHistory?: OrderStatusHistory[];
  itemCount?: number;
}

export interface OrdersResponse {
  data: Order[];
  total: number;
  page: number;
  limit: number;
}

export interface OrderStatusHistory {
  status: OrderStatus;
  changedAt: string;
  note?: string;
}

export interface OrderFilters {
  status?: OrderStatus | "";
  paymentStatus?: PaymentStatus | "";
  search?: string;
  deliveryDateFrom?: string;
  deliveryDateTo?: string;
  page?: number;
  limit?: number;
}

export interface UpdateOrderStatusDto {
  status: OrderStatus;
  notes?: string;
  stockDisposition?: "RETURN" | "LOSS";
}

export interface ApplyDiscountDto {
  discountAmount: number; // toujours en TND
  discountNotes?: string;
}

export interface CreateOrderPaymentDto {
  amount: number;
  discountAmount?: number;
  paymentMethod: PaymentMethod;
  paymentType?: PaymentType;
  paymentStatus: "PAID" | "PARTIAL";
  notes?: string;
}

export interface CreateDepositDto {
  amount: number;
  paymentMethod?: PaymentMethod;
  notes?: string;
}

export type DeliveryType = "MAGASIN" | "LIVRAISON";

export type OrderSource =
  | "APP"
  | "PHONE"
  | "MAGASIN"
  | "INSTAGRAM"
  | "FACEBOOK";

export type PaymentMethod = "CASH" | "CARD" | "VIREMENT" | "CHEQUE";

export type PaymentType = "DEPOSIT" | "PAYMENT";

export type OrderStatus =
  | "DRAFT"
  | "PENDING"
  | "CONFIRMED"
  | "PREPARING"
  | "READY"
  | "DELIVERED"
  | "CANCELLED";

export type PaymentStatus =
  | "PENDING"
  | "PARTIAL"
  | "PAID"
  | "CANCELLED"
  | "FAILED"
  | "REFUNDED";

export type ProductType = "BOUQUET" | "CUSTOM";

// ─── OrderPayment ─────────────────────────────────────────────────────────────

export interface OrderPayment {
  id: string;
  orderId: string;
  amount: number;
  discountAmount: number;
  paymentMethod: PaymentMethod;
  paymentType: PaymentType;
  paymentStatus: "PAID" | "PARTIAL";
  notes?: string;
  paidAt: string;
  createdAt: string;
}

// ─── OrderItem ────────────────────────────────────────────────────────────────

export interface CustomCompositionItem {
  productId: string;
  productName: string;
  quantity: number;
  unitPrice: number;
}

export interface OrderItem {
  id: string;
  orderId: string;
  productType: "BOUQUET" | "CUSTOM";
  bouquetId?: string;
  bouquetName: string;
  bouquetImage?: string;
  customComposition?: CustomCompositionItem[];
  quantity: number;
  unitPrice: number;
  subtotal: number;
}

// ─── DTOs (appels API) ────────────────────────────────────────────────────────

export interface DeliveryZone {
  id: string;
  name: string;
  price: number;
  description?: string;
  isActive?: boolean;
}

export interface ConfirmDraftWithItemsDto {
  items: (Pick<OrderItem, "productType" | "bouquetId" | "bouquetName" | "bouquetImage" | "customComposition" | "quantity" | "unitPrice"> & {
    saveBouquet?: { name: string; categoryId: string; description?: string; price?: number };
  })[];
  paymentAmount: number;
  paymentStatus: "PAID" | "PARTIAL" | "PENDING";
  discountAmount?: number;
  paymentNotes?: string;
  paymentMethod?: PaymentMethod;
}

export interface CreateWalkInOrderDto
  extends Omit<CreateDraftOrderDto, "items">, ConfirmDraftWithItemsDto {}

export interface CreateDraftOrderDto {
  customerName: string;
  customerEmail?: string;
  customerPhone: string;
  deliveryType: DeliveryType;
  deliveryDate: string;
  deliveryTime?: string;
  deliveryAddress?: string;
  deliveryNotes?: string;
  deliveryZone?: string;
  deliveryPrice?: number;
  orderSource: "PHONE" | "MAGASIN" | "INSTAGRAM" | "FACEBOOK"; // APP non autorisé depuis le portail
  totalAmount?: number;
  items?: Partial<OrderItem>[];
  notes?: string;
}

// ─── Dashboard KPIs ──────────────────────────────────────────────────────────

export interface DailyStats {
  date?: string;
  count: number;
  orderDelta?: number;
  revenue: number;
  delta: number | null; // % vs yesterday
}

export interface DashboardStats {
  today: DailyStats;
  preparing: number;
  pending: number;
  ready: number;
  lowStockCount: number;
  toDeliverToday: number;
  weeklySales: WeeklySale[];
  recentOrders: Order[];
}

export interface WeeklySale {
  date: string;
  day: string;
  orders: number;
  revenue: number;
}

// ─── Daily Payments ──────────────────────────────────────────────────────────

export interface PaymentHistoryItem {
  id: string;
  amount: number;
  paymentMethod: PaymentMethod;
  paymentType: PaymentType;
  paymentStatus: PaymentStatus;
  notes?: string;
  paidAt: string;
}

export interface DailyPaymentItem {
  id: string;
  orderNumber: string;
  customerName: string;
  customerPhone: string;
  status: string;
  paymentStatus: PaymentStatus;
  paymentMethod: PaymentMethod;
  paymentType: PaymentType;
  totalAmount: number;
  finalAmount: number;
  paidAmount: number;
  depositAmount: number;
  remainingAmount: number;
  paymentLabel: string;
  deliveryType: string;
  deliveryDate: string;
  paymentHistory: PaymentHistoryItem[];
}

export interface DailyPaymentsSummary {
  date: string;
  totalOrders: number;
  totalCollected: number;
  /** Somme des montants encaissés sur les commandes entièrement payées */
  fullyPaid: number;
  /** Somme des montants encaissés sur les commandes partiellement payées */
  partiallyPaid: number;
  orders: DailyPaymentItem[];
}

export interface Category {
  id: string;
  name: string;
  slug: string;
  description?: string;
  image_url?: string;
  created_at: string;
}

// ─── Pagination ──────────────────────────────────────────────────────────────

export interface PaginatedResponse<T> {
  data: T[];
  total: number;
  page: number;
  limit: number;
}

export interface PaginationParams {
  page?: number;
  limit?: number;
  search?: string;
}
