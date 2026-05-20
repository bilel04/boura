import { OrderCancelledPayload } from '../entities/notification.entity';

export const ORDER_CANCELLED_EVENT = 'order.cancelled';

export class OrderCancelledEvent {
  constructor(public readonly payload: OrderCancelledPayload) {}
}
