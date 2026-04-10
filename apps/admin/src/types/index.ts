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

export type DeliveryType = "MAGASIN" | "LIVRAISON";

export type OrderStatus =
  | "PENDING"
  | "CONFIRMED"
  | "PREPARING"
  | "READY"
  | "DELIVERED"
  | "CANCELLED";

export type PaymentStatus =
  | "PENDING"
  | "PAID"
  | "CANCELLED"
  | "FAILED"
  | "REFUNDED";

export interface OrderItem {
  id: string;
  bouquet_id: string;
  bouquet_name: string;
  quantity: number;
  unit_price: number;
  image_url?: string;
}

export interface Order {
  id: string;
  orderNumber: string;
  customerName: string;
  customerEmail: string;
  customerPhone: string;
  deliveryAddress?: string;
  deliveryDate: string;
  deliveryNotes?: string;
  deliveryZone?: string;
  deliveryPrice?: number; // fee of delivery
  totalAmount: number;
  deliveryType: DeliveryType;
  status: OrderStatus;
  paymentStatus: PaymentStatus;
  notes?: string;
  createdAt: string;
  updatedAt: string;
  itemCount?: number;
}

export interface OrdersResponse {
  data: Order[];
  total: number;
  page: number;
  limit: number;
}

// ─── Dashboard KPIs ──────────────────────────────────────────────────────────

export interface DailyStats {
  count: number;
  revenue: number;
  delta: number; // % vs yesterday
}

export interface DashboardStats {
  today: DailyStats;
  preparing: number;
  pending: number;
  ready: number;
  lowStockCount: number;
  weeklySales: WeeklySale[];
  recentOrders: Order[];
}

export interface WeeklySale {
  date: string;
  day: string;
  orders: number;
  revenue: number;
}

// ─── Products / Bouquets ─────────────────────────────────────────────────────

export interface Category {
  id: string;
  name: string;
  slug: string;
  description?: string;
  image_url?: string;
  created_at: string;
}

export interface Bouquet {
  id: string;
  name: string;
  slug: string;
  description: string;
  price: number;
  stock: number;
  category: Category;
  images: string[];
  is_active: boolean;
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
