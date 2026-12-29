import { ConfigService } from '@nestjs/config';
import { primaryOrigin } from '../common/origins';
import { Shop, SHOP_NAMES } from '../common/shop';
import { slotLabel } from '../email/templates/format';
import type { OrderReceivedPayload, ReceivedPayment } from '../email/templates/order-received.template';
import type { PaymentDetailsDto } from '../payments/dto/payment-details.dto';
import { SHOP_INFO_DEFAULTS, ShopInfo } from '../shop-info/shop-info.definitions';
import { DeliveryType, Order, OrderStatus, PaymentChoice } from './entities/order.entity';
import type { OrderItem } from './entities/order-item.entity';
import { trackingUrl } from './tracking-url';

const cents = (amount: number) => Math.round(amount * 100);

/**
 * L'adresse d'une photo vient du navigateur du client : seule une image du stockage
 * de Boura entre dans un e-mail.
 */
function ownImage(url: string | undefined, storageUrl: string): string | undefined {
  if (!url || !storageUrl.startsWith('https://')) return undefined;
  try {
    const { href } = new URL(url);
    return href.startsWith(`${storageUrl.replace(/\/+$/, '')}/storage/v1/object/public/`) ? href : undefined;
  } catch {
    return undefined;
  }
}

/** Le même ordre d'un essai à l'autre : la clé d'envoi dépend du contenu. */
const byEntry = (a: OrderItem, b: OrderItem) =>
  (a.createdAt?.getTime() ?? 0) - (b.createdAt?.getTime() ?? 0) || a.id.localeCompare(b.id);

function payment(order: Order, shop: { shop: string; address: string }, payTo?: PaymentDetailsDto): ReceivedPayment {
  if (order.status !== OrderStatus.AWAITING_PAYMENT || !order.paymentDueAt) {
    return { method: 'HANDOVER', cash: order.paymentChoice === PaymentChoice.CASH };
  }
  const dueAt = order.paymentDueAt;
  const beneficiary = payTo?.beneficiary ?? '';
  switch (order.paymentChoice) {
    case PaymentChoice.BANK_TRANSFER:
      return { method: 'BANK_TRANSFER', beneficiary, rib: payTo?.rib ?? '', iban: payTo?.iban || undefined, dueAt };
    case PaymentChoice.MONEY_TRANSFER:
      return { method: 'MONEY_TRANSFER', beneficiary, dueAt };
    default:
      return { method: 'SHOP', ...shop, dueAt };
  }
}

/** Ce que l'e-mail « Commande reçue » dit d'une commande. `order.items` doit être chargé. */
export function orderReceivedPayload(order: Order, context: {
  config: ConfigService;
  shopInfo: ShopInfo;
  payTo?: PaymentDetailsDto;
}): OrderReceivedPayload {
  const { config, shopInfo, payTo } = context;
  const shop = {
    shop: `Boura ${SHOP_NAMES[order.shop]}`,
    address: order.shop === Shop.HOUMT_SOUK ? shopInfo.houmtSoukAddress : shopInfo.address,
  };
  // Une réservation peut n'avoir ni article ni prix : rien à détailler
  // Un paiement d'avance attendu se détaille toujours, même pour les seuls frais de livraison
  // Des articles offerts se détaillent aussi : la livraison peut rester à régler
  const priced = !!order.items?.length
    || cents(order.totalAmount) > cents(order.deliveryPrice)
    || order.status === OrderStatus.AWAITING_PAYMENT;
  const storageUrl = config.get<string>('SUPABASE_URL') ?? '';
  return {
    customerEmail: order.customerEmail,
    customerName: order.customerName,
    orderNumber: order.orderNumber,
    items: priced
      ? [...(order.items ?? [])].sort(byEntry).map((item) => ({
          name: item.bouquetName,
          quantity: item.quantity,
          unitPrice: item.unitPrice,
          subtotal: item.subtotal,
          image: ownImage(item.bouquetImage, storageUrl),
        }))
      : [],
    amounts: priced
      ? {
          subtotal: (cents(order.totalAmount) - cents(order.deliveryPrice)) / 100,
          delivery: order.deliveryPrice,
          // Certaines remises d'encaissement ne sont pas dans discountAmount
          discount: Math.max(0, cents(order.totalAmount) - cents(order.finalAmount)) / 100,
          total: order.finalAmount,
          paid: order.paidAmount,
          due: Math.max(0, cents(order.finalAmount) - cents(order.paidAmount)) / 100,
        }
      : null,
    // La colonne `date` arrive en texte, une saisie en Date
    day: new Date(order.deliveryDate).toISOString().slice(0, 10),
    slot: slotLabel(order.slotStart ?? order.deliveryTime, order.slotEnd),
    handover: order.deliveryType === DeliveryType.LIVRAISON
      ? { mode: 'delivery', address: order.deliveryAddress ?? '', zone: order.deliveryZone ?? '' }
      : { mode: 'pickup', ...shop },
    recipientName: order.recipientName ?? null,
    payment: payment(order, shop, payTo),
    imagesUrl: `${primaryOrigin(config.get<string>('FRONTEND_CLIENT_URL'))}/email`,
    secureUrl: trackingUrl(config, order),
    contact: {
      phone: shopInfo.phone || SHOP_INFO_DEFAULTS.phone,
      email: shopInfo.email || SHOP_INFO_DEFAULTS.email,
    },
  };
}
