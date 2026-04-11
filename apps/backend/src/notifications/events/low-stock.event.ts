import { LowStockPayload } from '../entities/notification.entity';

export const LOW_STOCK_EVENT = 'stock.low';

export class LowStockEvent {
  constructor(public readonly payload: LowStockPayload) {}
}
