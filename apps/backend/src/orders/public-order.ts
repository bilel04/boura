import type { PublicOrderDto } from './dto/order.response.dto';
import type { Order } from './entities/order.entity';
import type { Delivery } from '../deliveries/entities/delivery.entity';
import type { OrderRefund } from './entities/order-refund.entity';

/**
 * Ce que le client voit de sa commande, champ par champ : les notes, l'auteur et
 * l'historique restent au back-office, comme toute colonne ajoutée plus tard.
 */
export function toPublicOrder(order: Order, delivery?: Delivery | null, refunds: OrderRefund[] = []): PublicOrderDto {
  return {
    ...(delivery?.deliveredTo && delivery.closedAt
      ? { handedOver: { to: delivery.deliveredTo, at: delivery.closedAt } }
      : {}),
    ...(refunds.length ? { refunds: refunds.map(({ amount, refundedAt }) => ({ amount, at: refundedAt })) } : {}),
    ...(order.refundPending ? { refundDue: true } : {}),
    id: order.id,
    orderNumber: order.orderNumber,
    verificationToken: order.verificationToken,
    customerName: order.customerName,
    customerEmail: order.customerEmail,
    customerPhone: order.customerPhone,
    deliveryType: order.deliveryType,
    shop: order.shop,
    deliveryAddress: order.deliveryAddress,
    isGift: order.isGift,
    recipientName: order.recipientName,
    recipientPhone: order.recipientPhone,
    cardMessage: order.cardMessage,
    cardAnonymous: order.cardAnonymous,
    deliveryDate: order.deliveryDate,
    deliveryTime: order.deliveryTime,
    slotId: order.slotId,
    slotStart: order.slotStart,
    slotEnd: order.slotEnd,
    deliveryNotes: order.deliveryNotes,
    deliveryZone: order.deliveryZone,
    deliveryPrice: order.deliveryPrice,
    totalAmount: order.totalAmount,
    status: order.status,
    paymentStatus: order.paymentStatus,
    paymentChoice: order.paymentChoice,
    paymentDueAt: order.paymentDueAt,
    discountAmount: order.discountAmount,
    finalAmount: order.finalAmount,
    paidAmount: order.paidAmount,
    depositAmount: order.depositAmount,
    orderSource: order.orderSource,
    items: order.items.map((item) => ({
      id: item.id,
      orderId: item.orderId,
      productType: item.productType,
      bouquetId: item.bouquetId,
      bouquetName: item.bouquetName,
      bouquetImage: item.bouquetImage,
      // `&&` et non `?.` : un article sans composition garde `null` dans la réponse
      customComposition:
        item.customComposition &&
        item.customComposition.map(({ productId, productName, quantity, unitPrice }) => ({
          productId, productName, quantity, unitPrice,
        })),
      quantity: item.quantity,
      unitPrice: item.unitPrice,
      subtotal: item.subtotal,
      createdAt: item.createdAt,
    })),
    createdAt: order.createdAt,
    updatedAt: order.updatedAt,
  };
}
