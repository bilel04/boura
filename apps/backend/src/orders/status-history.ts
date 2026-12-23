import type { OrderStatus, OrderStatusEvent } from './entities/order.entity';

export function createStatusEvent(status: OrderStatus, notes?: string, by?: string): OrderStatusEvent {
  const note = notes?.trim();
  return {
    status,
    changedAt: new Date().toISOString(),
    ...(note ? { note } : {}),
    ...(by ? { by } : {}),
  };
}
