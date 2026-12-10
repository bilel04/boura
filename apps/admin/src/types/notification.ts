export type NotificationType =
  | "NEW_ORDER"
  | "ORDER_CANCELLED"
  | "LOW_STOCK"
  | "DRAFT_ORDER_CONFIRMED";

export interface NewOrderPayload {
  orderId: string;
  orderNumber: string;
  customerName: string;
  totalAmount: number;
  itemCount: number;
  deliveryZone: string | null;
}

export interface OrderCancelledPayload {
  orderId: string;
  orderNumber: string;
  customerName: string;
  totalAmount: number;
}

export interface LowStockPayload {
  productId: string;
  productName: string;
  currentStock: number;
  threshold: number;
}

export interface DraftOrderConfirmedPayload {
  orderId: string;
  orderNumber: string;
  customerName: string;
  totalAmount: number;
}

export type NotificationPayload =
  | NewOrderPayload
  | OrderCancelledPayload
  | LowStockPayload
  | DraftOrderConfirmedPayload;

export interface Notification {
  id: string;
  type: NotificationType;
  payload: NotificationPayload;
  readBy: string[];
  createdAt: string;
  expiresAt: string | null;
}

export type InboxNotification = Omit<Notification, "readBy"> & {
  isRead: boolean;
};
