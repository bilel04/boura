import { randomUUID } from 'node:crypto';
import { join } from 'node:path';
import { DataSource } from 'typeorm';
import { Shop } from '../common/shop';
import { shopDay } from '../common/shop-day';
import { Notification, NotificationType } from '../notifications/entities/notification.entity';
import type { NotificationsGateway } from '../notifications/notifications.gateway';
import { NotificationsService } from '../notifications/notifications.service';
import { OrderItem, ProductType } from '../orders/entities/order-item.entity';
import { OrderPayment, PaymentMethod } from '../orders/entities/order-payment.entity';
import { OrderRefund } from '../orders/entities/order-refund.entity';
import { DeliveryType, Order, OrderSource, OrderStatus } from '../orders/entities/order.entity';
import { PaymentStatus } from '../orders/enums/payment-status.enum';
import { OrderLifecycleService } from '../orders/order-lifecycle.service';
import { OrderQueriesService } from '../orders/order-queries.service';
import { OrderRetentionService } from '../orders/order-retention.service';
import { CashJournalService } from '../payments/cash-journal.service';
import { HandoversService } from '../payments/handovers.service';
import { PaymentsService } from '../payments/payments.service';
import { SettingsService } from '../settings/settings.service';
import { Setting } from '../settings/entities/setting.entity';
import { SlotsService } from '../slots/slots.service';
import { StockService } from '../stock/stock.service';
import { WorkshopService } from '../orders/workshop.service';
import { Role, User } from '../users/entities/user.entity';
import { addDays } from '../slots/slot-rules';
import { CourierService } from './courier.service';
import { Job } from '../jobs/entities/job.entity';
import { JobType } from '../jobs/job.types';
import { Delivery, DeliveryStatus, FailureReason } from './entities/delivery.entity';
import { ToursService } from './tours.service';

const url = process.env.BOURA_TEST_DATABASE_URL;
const postgres = url ? describe : describe.skip;

postgres('Tournées et caisse des livreurs sur PostgreSQL', () => {
  const schema = 'test_deliveries_' + randomUUID().replace(/-/g, '');
  const today = shopDay();
  let db: DataSource;
  let tours: ToursService;
  let courier: CourierService;
  let handovers: HandoversService;
  let lifecycle: OrderLifecycleService;
  let queries: OrderQueriesService;
  let journal: CashJournalService;
  let payments: PaymentsService;
  let admin: User;
  let karim: User;
  let mehdi: User;

  const account = (name: string, role = Role.COURIER) => db.manager.save(User, {
    email: `${randomUUID()}@boura.test`, name, role, passwordHash: 'x',
  });

  /** Une livraison du jour, à encaisser à la porte sauf indication. */
  async function order(changes: Partial<Order> = {}) {
    const total = changes.finalAmount ?? 68;
    const saved = await db.manager.save(Order, db.manager.create(Order, {
      customerName: 'Sonia Jlassi', customerEmail: 'sonia@boura.test', customerPhone: '+21622123456',
      deliveryType: DeliveryType.LIVRAISON, deliveryDate: today as unknown as Date, deliveryAddress: '12 rue des Oliviers',
      deliveryNotes: 'Portail bleu', deliveryZone: 'Midoun', deliveryPrice: 7, totalAmount: total, finalAmount: total,
      status: OrderStatus.READY, orderSource: OrderSource.PHONE, slotStart: '09:00', slotEnd: '12:00', shop: Shop.MIDOUN,
      ...changes,
    }));
    await db.manager.save(OrderItem, {
      orderId: saved.id, productType: ProductType.BOUQUET, bouquetName: 'Lina', quantity: 1, unitPrice: total, subtotal: total,
    });
    return saved;
  }

  const save = (who: User, ids: string[], previous: string[] = [], changes: { shop?: Shop; date?: string } = {}) =>
    tours.save({ courierId: who.id, date: today, shop: Shop.MIDOUN, slotStart: '09:00', orderIds: ids, previous, ...changes });

  const stopOf = async (orderId: string) =>
    db.manager.findOneByOrFail(Delivery, { orderId, status: DeliveryStatus.ASSIGNED });

  /** Un arrêt parti, prêt à être remis. */
  async function departed(who: User, changes: Partial<Order> = {}) {
    const target = await order(changes);
    const slot = await db.manager.find(Delivery, { where: { courierId: who.id, status: DeliveryStatus.ASSIGNED } });
    await save(who, [...slot.map((stop) => stop.orderId), target.id], slot.map((stop) => stop.orderId));
    const stop = await stopOf(target.id);
    await courier.depart(who.id, stop.id, { actionId: randomUUID() });
    return { order: target, stopId: stop.id };
  }

  const remise = (amount: number) => ({ actionId: randomUUID(), deliveredTo: 'Sonia Jlassi', collected: amount });
  const reload = (id: string) => db.manager.findOneByOrFail(Order, { id });
  const receipts = (orderId: string) => db.manager.findBy(OrderPayment, { orderId });
  const alerts = (type: NotificationType) => db.manager.countBy(Notification, { type });
  const held = async (who: User) => (await handovers.pending()).find((cash) => cash.courierId === who.id)?.total ?? 0;
  const handover = (who: User, expected: number, counted: number, note?: string, requestId = randomUUID()) =>
    handovers.create({ courierId: who.id, shop: Shop.MIDOUN, expectedAmount: expected, countedAmount: counted, note, requestId }, admin.id);

  beforeAll(async () => {
    db = new DataSource({
      type: 'postgres', url, schema,
      extra: { options: `-c search_path=${schema},public` },
      entities: [join(__dirname, '../**/*.entity.ts')],
    });
    await db.initialize();
    await db.query(`CREATE SCHEMA "${schema}"`);
    await db.synchronize();
    const gateway = {
      broadcastToAdmins: () => Promise.resolve(), broadcastWorkshopChanged: () => Promise.resolve(),
    } as unknown as NotificationsGateway;
    const notifications = new NotificationsService(db.getRepository(Notification), gateway, db);
    const settings = new SettingsService(db.getRepository(Setting));
    payments = new PaymentsService(db.getRepository(OrderPayment), db.getRepository(Order), db);
    queries = new OrderQueriesService(db.getRepository(Order));
    lifecycle = new OrderLifecycleService(
      db, notifications, new StockService(db), queries, payments, new SlotsService(db, settings), settings,
    );
    tours = new ToursService(db, notifications);
    courier = new CourierService(db, notifications, payments);
    handovers = new HandoversService(db, payments);
    journal = new CashJournalService(db.getRepository(OrderPayment), db.getRepository(OrderRefund));
    admin = await account('Sana', Role.ADMIN);
  }, 30000);

  beforeEach(async () => {
    karim = await account('Karim');
    mehdi = await account('Mehdi');
  });

  afterAll(async () => {
    if (db?.isInitialized) {
      try { await db.query(`DROP SCHEMA "${schema}" CASCADE`); }
      finally { await db.destroy(); }
    }
  });

  it('affecte et ordonne une tournée d’une seule boutique, sans toucher ce qu’un autre écran a changé', async () => {
    const [first, second] = [await order(), await order({ status: OrderStatus.PREPARING })];
    const other = await order({ shop: Shop.HOUMT_SOUK });
    await save(karim, [second.id, first.id]);
    expect((await stopOf(second.id)).position).toBeLessThan((await stopOf(first.id)).position);
    // La liste affichée ne connaît pas la tournée enregistrée entre-temps
    await expect(save(karim, [first.id])).rejects.toThrow('changé ailleurs');
    await expect(save(mehdi, [first.id])).rejects.toThrow('affectée');
    await expect(save(karim, [second.id, first.id, other.id], [second.id, first.id], { shop: Shop.HOUMT_SOUK }))
      .rejects.toThrow('changé ailleurs');
    await expect(save(karim, [other.id], [], { shop: Shop.HOUMT_SOUK })).rejects.toThrow('une seule boutique');
    // Retirer et réordonner d'un seul geste
    await save(karim, [first.id], [second.id, first.id]);
    // Retiré avant départ : l'arrêt est clos, gardé, et ne se voit plus nulle part
    expect(await db.manager.findBy(Delivery, { orderId: second.id })).toMatchObject([
      { status: DeliveryStatus.FAILED, failureReason: FailureReason.RECALLED, departedAt: null },
    ]);
    expect((await courier.tour(karim.id)).stops.map((stop) => stop.orderNumber)).toEqual([first.orderNumber]);
    expect((await tours.day(today, Shop.MIDOUN)).orders.find((one) => one.id === second.id)!.delivery).toBeNull();
    await expect(save(admin, [second.id])).rejects.toThrow('livreur actif');
  });

  it('compte dans la bande des jours ce que la tournée du jour montre', async () => {
    const later = addDays(today, 3);
    const on = (date: string, changes: Partial<Order> = {}) => order({ deliveryDate: date as unknown as Date, ...changes });
    // Livrée au comptoir, sans tournée : masquée par le jour, donc ni comptée ni prise pour la première heure
    await on(later, { status: OrderStatus.DELIVERED, slotStart: '07:00', slotEnd: '08:00' });
    await on(later, { slotStart: '14:00', slotEnd: '16:00' });
    const { order: done, stopId } = await departed(karim);
    await courier.deliver(karim.id, stopId, remise(68));

    const days = await tours.days(today, Shop.MIDOUN);
    for (const day of days) {
      expect([day.date, day.deliveries]).toEqual([day.date, (await tours.day(day.date, Shop.MIDOUN)).orders.length]);
    }
    expect((await tours.day(today, Shop.MIDOUN)).orders.map((one) => one.id)).toContain(done.id);
    expect(days.find((day) => day.date === later)).toEqual({ date: later, deliveries: 1, start: '14:00', end: '16:00' });
  });

  it('compte dans la bande de l’atelier ce que les colonnes du jour montrent, retards compris', async () => {
    const workshop = new WorkshopService(db, lifecycle);
    const actor = { id: admin.id, role: Role.ADMIN, shop: Shop.MIDOUN };
    await order({ deliveryDate: addDays(today, -1) as unknown as Date });
    await order({ deliveryDate: addDays(today, 2) as unknown as Date, deliveryType: DeliveryType.MAGASIN });
    await order({ deliveryDate: addDays(today, 2) as unknown as Date, status: OrderStatus.CANCELLED });

    const days = await workshop.days(actor, today, Shop.MIDOUN);
    for (const day of days) {
      const shown = (await workshop.day(actor, day.date, Shop.MIDOUN)).orders;
      expect([day.date, day.orders]).toEqual([day.date, shown.filter((one) => one.status !== OrderStatus.CANCELLED).length]);
    }
  });

  it('n’affecte une commande qu’à un seul de deux livreurs simultanés', async () => {
    const target = await order();
    const results = await Promise.allSettled([save(karim, [target.id]), save(mehdi, [target.id])]);
    expect(results.filter((result) => result.status === 'fulfilled')).toHaveLength(1);
    expect(await db.manager.countBy(Delivery, { orderId: target.id })).toBe(1);
  });

  it('ne montre et n’ouvre au livreur que ses arrêts, champ par champ', async () => {
    const mine = await order({ isGift: true, recipientName: 'Ines', recipientPhone: '+21655000000', paidAmount: 68, notes: 'Note interne', cardMessage: 'Secret' });
    await save(karim, [mine.id]);
    const stop = await stopOf(mine.id);
    const action = { actionId: randomUUID() };
    await expect(courier.depart(mehdi.id, stop.id, action)).rejects.toThrow('introuvable');
    await expect(courier.deliver(mehdi.id, stop.id, remise(0))).rejects.toThrow('introuvable');
    await expect(courier.fail(mehdi.id, stop.id, { ...action, reason: FailureReason.NOBODY })).rejects.toThrow('introuvable');
    expect((await courier.tour(mehdi.id)).stops).toEqual([]);

    const { stops } = await courier.tour(karim.id);
    expect(stops).toEqual([{
      id: stop.id, orderNumber: mine.orderNumber, status: 'ASSIGNED', date: today, slotStart: '09:00', slotEnd: '12:00',
      shop: 'MIDOUN', cancelled: false, ready: true, blocked: null, name: 'Ines', bouquets: 1, amountDue: 0,
      address: '12 rue des Oliviers', zone: 'Midoun', landmark: 'Portail bleu', phone: '+21655000000',
      deliveredTo: null, collected: 0, failureReason: null, closedAt: null,
    }]);
    await courier.depart(karim.id, stop.id, action);
    const done = await courier.deliver(karim.id, stop.id, remise(0));
    expect(done).toMatchObject({ status: 'DELIVERED', address: null, landmark: null, phone: null, zone: null });
    expect((await reload(mine.id)).status).toBe(OrderStatus.DELIVERED);
    expect(await receipts(mine.id)).toEqual([]);
  });

  it('attend que le bouquet soit prêt, et n’envoie pas faire payer un destinataire', async () => {
    const preparing = await order({ status: OrderStatus.PREPARING });
    const gift = await order({ isGift: true, recipientName: 'Ines' });
    await save(karim, [preparing.id, gift.id]);
    await expect(courier.depart(karim.id, (await stopOf(preparing.id)).id, { actionId: randomUUID() })).rejects.toThrow('pas encore prêt');
    await expect(courier.depart(karim.id, (await stopOf(gift.id)).id, { actionId: randomUUID() })).rejects.toThrow('Cadeau');
    expect((await courier.tour(karim.id)).stops.find((stop) => stop.name === 'Ines')).toMatchObject({ amountDue: 0 });
  });

  it('ne bouge plus un arrêt parti, sauf après avoir coupé le livreur', async () => {
    const { order: gone } = await departed(karim);
    await expect(save(karim, [], [gone.id])).rejects.toThrow('changé ailleurs');
    await expect(save(mehdi, [gone.id])).rejects.toThrow('affectée');
    await expect(lifecycle.updateStatus(gone.id, { status: OrderStatus.PREPARING })).rejects.toThrow('en route avec Karim');
    const move = { slotId: undefined as unknown as string, deliveryDate: addDays(today, 2) };
    await expect(lifecycle.reschedule(gone.id, move)).rejects.toThrow('en route avec Karim');
    expect(await tours.load(karim.id)).toEqual({ pendingDeliveries: 1, cashHeld: 0 });

    await db.manager.update(User, karim.id, { isActive: false });
    await lifecycle.updateStatus(gone.id, { status: OrderStatus.PREPARING });
  });

  it('alerte quand un livreur envoie la remise d’un arrêt retiré entre-temps', async () => {
    const target = await order();
    await save(karim, [target.id]);
    const stop = await stopOf(target.id);
    // Le livreur est parti hors ligne ; la boutique retire l'arrêt et le donne à un collègue
    await save(karim, [], [target.id]);
    await save(mehdi, [target.id]);
    const before = await alerts(NotificationType.DELIVERY_REFUSED);
    await expect(courier.depart(karim.id, stop.id, { actionId: randomUUID() })).rejects.toThrow('déjà terminé');
    await expect(courier.deliver(karim.id, stop.id, remise(68))).rejects.toThrow('La boutique est prévenue');
    expect(await alerts(NotificationType.DELIVERY_REFUSED)).toBe(before + 1);
    expect(await receipts(target.id)).toEqual([]);
  });

  it('laisse reprendre les arrêts d’un compte qui n’est plus livreur', async () => {
    const { order: target } = await departed(karim);
    await db.manager.update(User, karim.id, { role: Role.FLEURISTE });
    const day = await tours.day(today, Shop.MIDOUN);
    expect(day.couriers.find((one) => one.id === karim.id)).toMatchObject({ available: false });
    expect(day.orders.find((one) => one.id === target.id)!.delivery).toMatchObject({ stranded: true });
    await save(mehdi, [target.id]);
    expect(await stopOf(target.id)).toMatchObject({ courierId: mehdi.id });
  });

  it('passe à un collègue la commande d’un livreur coupé en route', async () => {
    const { order: target } = await departed(karim);
    await expect(save(mehdi, [target.id])).rejects.toThrow('affectée');
    await db.manager.update(User, karim.id, { isActive: false });
    await save(mehdi, [target.id]);
    expect(await stopOf(target.id)).toMatchObject({ courierId: mehdi.id });
    expect(await db.manager.countBy(Delivery, {
      orderId: target.id, courierId: karim.id, status: DeliveryStatus.FAILED, failureReason: FailureReason.RECALLED,
    })).toBe(1);
  });

  it('ne marque pas livrée une commande partie tant que le livreur peut répondre', async () => {
    const { order: target, stopId } = await departed(karim);
    await expect(lifecycle.updateStatus(target.id, { status: OrderStatus.DELIVERED })).rejects.toThrow('en route avec Karim');
    await courier.deliver(karim.id, stopId, remise(68));
    expect(await receipts(target.id)).toHaveLength(1);
  });

  it('dit au client « en route » puis « remise », une fois chacun', async () => {
    const { order: target, stopId } = await departed(karim);
    const queued = async (kind: string) =>
      (await db.manager.findBy(Job, { type: JobType.ORDER_MESSAGE })).filter((job) =>
        job.payload.orderId === target.id && job.payload.kind === kind);
    expect(await queued('OUT')).toHaveLength(1);
    const action = remise(68);
    await courier.deliver(karim.id, stopId, action);
    await courier.deliver(karim.id, stopId, action);
    expect(await queued('DELIVERED')).toHaveLength(1);
  });

  it('écrit une seule livraison et un seul encaissement pour une remise envoyée deux fois', async () => {
    const { order: target, stopId } = await departed(karim);
    const action = remise(68);
    await Promise.all([courier.deliver(karim.id, stopId, action), courier.deliver(karim.id, stopId, action)]);
    await courier.deliver(karim.id, stopId, action);
    expect(await receipts(target.id)).toEqual([expect.objectContaining({
      amount: 68, paymentMethod: PaymentMethod.CASH, courierId: karim.id, handoverId: null,
    })]);
    expect(await reload(target.id)).toMatchObject({ status: OrderStatus.DELIVERED, paidAmount: 68, paymentStatus: PaymentStatus.PAID });
    await expect(courier.deliver(karim.id, stopId, remise(68))).rejects.toThrow('n’est plus en cours');
    expect(await receipts(target.id)).toHaveLength(1);
    expect((await queries.findByOrderNumberWithToken(target.orderNumber, target.verificationToken))?.handedOver)
      .toEqual({ to: 'Sonia Jlassi', at: expect.any(Date) as unknown });

    await db.manager.update(Order, target.id, { closedAt: new Date(Date.now() - 91 * 24 * 3_600_000) });
    await new OrderRetentionService(db).eraseRecipients();
    expect((await db.manager.findOneByOrFail(Delivery, { id: stopId })).deliveredTo).toBeNull();
  });

  it('refuse la remise d’une commande annulée entre-temps : rien n’est encaissé, l’admin est alerté', async () => {
    const { order: target, stopId } = await departed(karim);
    await lifecycle.updateStatus(target.id, { status: OrderStatus.CANCELLED, stockDisposition: 'LOSS' });
    const before = await alerts(NotificationType.DELIVERY_REFUSED);
    await expect(courier.deliver(karim.id, stopId, remise(68))).rejects.toThrow('annulée');
    expect(await alerts(NotificationType.DELIVERY_REFUSED)).toBe(before + 1);
    expect(await receipts(target.id)).toEqual([]);
    expect((await courier.tour(karim.id)).stops).toEqual([
      expect.objectContaining({ cancelled: true, amountDue: 0, address: null, phone: null }),
    ]);
  });

  it('refuse un montant qui a changé depuis l’écran', async () => {
    const { order: target, stopId } = await departed(karim);
    await payments.recordPayment(target.id, { amount: 20, paymentMethod: PaymentMethod.CASH, paymentStatus: PaymentStatus.PARTIAL });
    await expect(courier.deliver(karim.id, stopId, remise(68))).rejects.toThrow('48.00 TND');
    expect(await receipts(target.id)).toHaveLength(1);
    await courier.deliver(karim.id, stopId, remise(48));
    expect(await reload(target.id)).toMatchObject({ paidAmount: 68, status: OrderStatus.DELIVERED });
  });

  it('garde la commande prête après un échec, à réaffecter', async () => {
    const { order: target, stopId } = await departed(karim);
    const action = { actionId: randomUUID(), reason: FailureReason.NOBODY, note: 'Volets fermés' };
    await courier.fail(karim.id, stopId, action);
    const stop = await courier.fail(karim.id, stopId, action);
    expect(stop).toMatchObject({ status: 'FAILED', failureReason: 'NOBODY', address: null, amountDue: 0 });
    expect((await reload(target.id)).status).toBe(OrderStatus.READY);
    await save(mehdi, [target.id]);
    const day = await tours.day(today, Shop.MIDOUN);
    expect(day.orders.find((entry) => entry.id === target.id)?.delivery).toMatchObject({ courierName: 'Mehdi', status: 'ASSIGNED' });
  });

  it('solde tout à la remise de caisse, et tient l’égalité entre journal, caisse et livreurs', async () => {
    const first = await departed(karim);
    await courier.deliver(karim.id, first.stopId, remise(68));
    await expect(handover(karim, 68, 60)).rejects.toThrow('Expliquez');
    const second = await departed(karim, { finalAmount: 75 });
    await courier.deliver(karim.id, second.stopId, remise(75));
    await expect(handover(karim, 68, 68)).rejects.toThrow('Le total a changé');
    const requestId = randomUUID();
    const [a, b] = await Promise.all([
      handover(karim, 143, 138, 'Billet manquant', requestId), handover(karim, 143, 138, 'Billet manquant', requestId),
    ]);
    expect(a.id).toBe(b.id);
    expect(a).toMatchObject({ expectedAmount: 143, countedAmount: 138, gap: -5, receivedByName: 'Sana', courierName: 'Karim' });
    await expect(handover(karim, 143, 143)).rejects.toThrow('Le total a changé');
    expect(await held(karim)).toBe(0);

    const third = await departed(mehdi);
    await courier.deliver(mehdi.id, third.stopId, remise(68));
    await payments.refund(third.order.id, { amount: 10, reason: 'Fleurs abîmées', requestId: randomUUID() }, admin.id);

    const day = await journal.getDailyPayments(today);
    const cents = (amount: number) => Math.round(amount * 100);
    const [{ received }] = await db.query<{ received: string }[]>(
      `SELECT SUM(amount - discount_amount) AS received FROM order_payments WHERE payment_method = 'CASH'`,
    );
    const [{ refunded }] = await db.query<{ refunded: string }[]>(`SELECT SUM(amount) AS refunded FROM order_refunds`);
    const [{ gaps }] = await db.query<{ gaps: string }[]>(`SELECT SUM(counted_amount - expected_amount) AS gaps FROM cash_handovers`);
    // Tout s'est passé aujourd'hui : la caisse du jour et les livreurs font le compte
    expect(cents(day.netCash) + cents(day.withCouriers)).toBe(cents(Number(received) - Number(refunded) + Number(gaps)));
    expect(day.handovers).toEqual([expect.objectContaining({ countedAmount: 138, gap: -5 })]);
    const total = (await handovers.pending()).reduce((sum, cash) => sum + cents(cash.total), 0);
    expect(cents(day.withCouriers)).toBe(total);
  });
});
