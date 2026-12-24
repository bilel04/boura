import type { EntityManager } from 'typeorm';
import { enqueue } from '../jobs/enqueue';
import { JobType, PaymentRequestKind } from '../jobs/job.types';

/**
 * Le message qui dit quoi payer, le rappel à mi-délai et l'annulation à
 * l'échéance, inscrits avec le changement qui les motive.
 */
export async function schedulePayment(
  manager: EntityManager,
  orderId: string,
  dueAt: Date,
  kind: Extract<PaymentRequestKind, 'INSTRUCTIONS' | 'REJECTED'>,
  now = new Date(),
): Promise<void> {
  const due = dueAt.toISOString();
  const key = `${orderId}:${due}`;
  const halfway = new Date((now.getTime() + dueAt.getTime()) / 2);
  await enqueue(manager, JobType.PAYMENT_REQUEST, { orderId, kind, dueAt: due }, `payment-${kind}:${key}:${now.getTime()}`);
  await enqueue(manager, JobType.PAYMENT_REQUEST, { orderId, kind: 'REMINDER', dueAt: due }, `payment-REMINDER:${key}`, halfway);
  await enqueue(manager, JobType.PAYMENT_EXPIRY, { orderId, dueAt: due }, `payment-expiry:${key}`, dueAt);
}
