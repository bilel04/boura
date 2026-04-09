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

export type OrderStatus =
  | "PENDING"
  | "CONFIRMED"
  | "PREPARING"
  | "READY"
  | "DELIVERED"
  | "CANCELLED";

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
  reference: string;
  customer_name: string;
  customer_email: string;
  customer_phone: string;
  delivery_address: string;
  city: string;
  status: OrderStatus;
  total_amount: number;
  items: OrderItem[];
  notes?: string;
  created_at: string;
  updated_at: string;
}

export interface OrdersResponse {
  data: Order[];
  total: number;
  page: number;
  limit: number;
}

// ─── Dashboard KPIs ──────────────────────────────────────────────────────────

export interface DashboardStats {
  orders_today: number;
  orders_today_delta: number; // % vs yesterday
  revenue_today: number;
  revenue_today_delta: number;
  pending_orders: number;
  low_stock_count: number;
  weekly_sales: WeeklySale[];
  recent_orders: Order[];
}

export interface WeeklySale {
  day: string; // "Lun", "Mar", ...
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
