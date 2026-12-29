import { ConfigService } from '@nestjs/config';
import { Shop } from '../common/shop';
import { SHOP_INFO_DEFAULTS } from '../shop-info/shop-info.definitions';
import { DeliveryType, Order, OrderStatus, PaymentChoice } from './entities/order.entity';
import { orderReceivedPayload } from './order-received';

const config = new ConfigService({
  FRONTEND_CLIENT_URL: 'https://boura.tn/,https://previsualisation.boura.tn',
  SUPABASE_URL: 'https://projet.supabase.co',
});
const photo = 'https://projet.supabase.co/storage/v1/object/public/bouquets/a.webp';

const item = (id: string, createdAt: string, bouquetImage?: string) => ({
  id, bouquetName: id, bouquetImage, quantity: 1, unitPrice: 30, subtotal: 30, createdAt: new Date(createdAt),
});

const order = (changes: Partial<Order> = {}) => ({
  orderNumber: 'BR-1', verificationToken: 'jeton', customerName: 'Sarra', customerEmail: 'sarra@boura.test',
  status: OrderStatus.PENDING, paymentChoice: PaymentChoice.CASH, shop: Shop.MIDOUN,
  deliveryType: DeliveryType.MAGASIN, deliveryDate: '2026-12-26' as unknown as Date,
  slotStart: '10:00', slotEnd: '12:30', deliveryPrice: 0, totalAmount: 30, finalAmount: 30, paidAmount: 0,
  items: [item('b', '2026-12-20T10:00:00Z'), item('a', '2026-12-20T09:00:00Z', photo)],
  ...changes,
} as Order);

const payload = (changes: Partial<Order> = {}, shopInfo = SHOP_INFO_DEFAULTS as Record<string, string>) =>
  orderReceivedPayload(order(changes), { config, shopInfo: shopInfo as never });

describe('orderReceivedPayload', () => {
  it('range les articles dans l’ordre de saisie et pointe les images publiques', () => {
    const result = payload();
    expect(result.items.map((line) => line.name)).toEqual(['a', 'b']);
    expect(result.imagesUrl).toBe('https://boura.tn/email');
    expect(result).toMatchObject({ day: '2026-12-26', slot: 'de 10 h à 12 h 30', payment: { method: 'HANDOVER', cash: true } });
  });

  it.each([
    ['https://ailleurs.test/a.webp'],
    ['http://projet.supabase.co/storage/v1/object/public/a.webp'],
    ['https://projet.supabase.co.ailleurs.test/storage/v1/object/public/a.webp'],
    ['https://projet.supabase.co/storage/v1/object/public/../../../autre'],
    ['pas une adresse'],
  ])('écarte la photo %s, hors du stockage de Boura', (url) => {
    expect(payload({ items: [item('a', '2026-12-20T09:00:00Z', url)] as Order['items'] }).items[0].image).toBeUndefined();
  });

  it('garde une photo du stockage', () => {
    expect(payload().items[0].image).toBe(photo);
  });

  it('calcule remise, acompte et reste par différence', () => {
    expect(payload({ totalAmount: 70, deliveryPrice: 10, finalAmount: 64.5, paidAmount: 20 }).amounts)
      .toEqual({ subtotal: 60, delivery: 10, discount: 5.5, total: 64.5, paid: 20, due: 44.5 });
  });

  it('ne détaille rien d’une réservation sans prix, frais de livraison compris', () => {
    const result = payload({ items: [], totalAmount: 8, finalAmount: 8, deliveryPrice: 8 });
    expect(result).toMatchObject({ items: [], amounts: null });
  });

  it('détaille des articles offerts quand la livraison reste à payer d’avance', () => {
    const items = [{ ...item('a', '2026-12-20T09:00:00Z'), unitPrice: 0, subtotal: 0 }] as Order['items'];
    const result = payload({
      items, totalAmount: 8, finalAmount: 8, deliveryPrice: 8,
      status: OrderStatus.AWAITING_PAYMENT, paymentChoice: PaymentChoice.BANK_TRANSFER, paymentDueAt: new Date('2026-12-25T17:00:00Z'),
    });
    expect(result.payment.method).toBe('BANK_TRANSFER');
    expect(result.amounts).toMatchObject({ subtotal: 0, delivery: 8, due: 8 });
    expect(result.items).toHaveLength(1);
  });

  it('détaille des articles offerts quand la livraison se paie à la remise', () => {
    const items = [{ ...item('a', '2026-12-20T09:00:00Z'), unitPrice: 0, subtotal: 0 }] as Order['items'];
    const result = payload({ items, totalAmount: 8, finalAmount: 8, deliveryPrice: 8 });
    expect(result.payment.method).toBe('HANDOVER');
    expect(result.amounts).toMatchObject({ subtotal: 0, delivery: 8, due: 8 });
    expect(result.items).toHaveLength(1);
  });

  it('prend le téléphone et l’e-mail des réglages, ou ceux par défaut', () => {
    expect(payload({}, { ...SHOP_INFO_DEFAULTS, phone: '+216 11 222 333', email: '' }).contact)
      .toEqual({ phone: '+216 11 222 333', email: SHOP_INFO_DEFAULTS.email });
  });

  it('prend la boutique de la commande, sans inventer son adresse', () => {
    expect(payload({ shop: Shop.HOUMT_SOUK }).handover).toEqual({ mode: 'pickup', shop: 'Boura Houmt Souk', address: '' });
    expect(payload().handover).toEqual({ mode: 'pickup', shop: 'Boura Midoun', address: SHOP_INFO_DEFAULTS.address });
  });
});
