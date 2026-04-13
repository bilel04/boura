import type {
  Notification,
  NewOrderPayload,
  OrderCancelledPayload,
  LowStockPayload,
  DraftOrderConfirmedPayload,
} from "@/types/notification";

export function formatRelativeTime(dateStr: string): string {
  const diff = Date.now() - new Date(dateStr).getTime();
  const mins = Math.floor(diff / 60000);
  if (mins < 1) return "À l'instant";
  if (mins < 60) return `Il y a ${mins} min`;
  const hours = Math.floor(mins / 60);
  if (hours < 24) return `Il y a ${hours}h`;
  return new Date(dateStr).toLocaleDateString("fr-FR", {
    day: "2-digit",
    month: "short",
  });
}

export function isNewOrder(
  n: Notification,
): n is Notification & { payload: NewOrderPayload } {
  return n.type === "NEW_ORDER";
}

export function isOrderCancelled(
  n: Notification,
): n is Notification & { payload: OrderCancelledPayload } {
  return n.type === "ORDER_CANCELLED";
}

export function isLowStock(
  n: Notification,
): n is Notification & { payload: LowStockPayload } {
  return n.type === "LOW_STOCK";
}

export function isOrderDraftConfirmed(
  n: Notification,
): n is Notification & { payload: DraftOrderConfirmedPayload } {
  return n.type === "DRAFT_ORDER_CONFIRMED";
}
