export enum Role {
  ADMIN = 'ADMIN',
  FLEURISTE = 'FLEURISTE',
}

export enum OrderStatus {
  DRAFT= 'DRAFT',
  PENDING = 'PENDING',
  CONFIRMED = 'CONFIRMED',
  PREPARING = 'PREPARING',
  READY = 'READY',
  DELIVERED = 'DELIVERED',
  CANCELLED = 'CANCELLED',
}

export interface User {
  id: string;
  email: string;
  name: string;
  role: Role;
  is_active: boolean;
}

export interface Product {
  id: string;
  name: string;
  description: string;
  price: number;
  stock_quantity: number;
  is_available: boolean;
  images: string[];
}

// DTOs
export interface CreateOrderDto {
  customer_name: string;
  customer_email: string;
  customer_phone: string;
  delivery_address: string;
  delivery_date: string;
  items: OrderItemDto[];
  notes?: string;
}

export interface OrderItemDto {
  product_type: 'BOUQUET' | 'CUSTOM';
  product_id?: string;
  quantity: number;
  custom_composition?: { product_id: string; quantity: number }[];
}