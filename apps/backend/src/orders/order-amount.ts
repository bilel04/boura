import { Order, OrderSource } from './entities/order.entity';

// Historical web totals store merchandise only. Staff-entered totals include delivery.
export function grossOrderAmount(order: Order): number {
  const webOrder = order.orderSource === OrderSource.APP && !order.createdBy;
  return Number(order.totalAmount) + (webOrder ? Number(order.deliveryPrice) : 0);
}
