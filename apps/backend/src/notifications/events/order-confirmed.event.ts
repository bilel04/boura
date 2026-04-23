import { DraftOrderConfirmedPayload } from '../entities/notification.entity';

export const DRAFT_ORDER_CONFIRMED_EVENT = 'draft-order.confirmed';

export class DraftOrderConfirmedEvent {
  constructor(public readonly payload: DraftOrderConfirmedPayload) {}
}
