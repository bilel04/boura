import { NewOrderPayload } from '../entities/notification.entity';

// Nom de l'event interne — remplacé par un topic Kafka dans le futur
export const ORDER_CREATED_EVENT = 'order.created';

export class OrderCreatedEvent {
  constructor(public readonly payload: NewOrderPayload) {}
}
