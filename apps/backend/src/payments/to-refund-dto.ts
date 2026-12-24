import type { OrderRefund } from '../orders/entities/order-refund.entity';
import type { RefundDto } from './dto/refund.response.dto';

export function toRefundDto(refund: OrderRefund): RefundDto {
  return {
    id: refund.id,
    orderId: refund.orderId,
    shop: refund.shop,
    amount: refund.amount,
    reason: refund.reason,
    handedTo: refund.handedTo ?? null,
    createdBy: refund.createdBy ?? null,
    refundedAt: refund.refundedAt,
    voidedAt: refund.voidedAt ?? null,
    voidedBy: refund.voidedBy ?? null,
    voidReason: refund.voidReason ?? null,
  };
}
