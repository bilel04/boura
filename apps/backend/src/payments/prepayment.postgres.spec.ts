import 'reflect-metadata';
import { randomUUID } from 'node:crypto';
import { INestApplication } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import { DataSource } from 'typeorm';
import * as bcrypt from 'bcryptjs';
import { User } from '../users/entities/user.entity';
import { ProductType } from '../orders/entities/order-item.entity';
import { OrderPayment, PaymentMethod } from '../orders/entities/order-payment.entity';
import { PaymentDetailsChange } from './entities/payment-details-change.entity';
import { PaymentDetailsService } from './payment-details.service';
import { shopDay } from '../common/shop-day';
import { Shop } from '../common/shop';
import { Notification, NotificationType } from '../notifications/entities/notification.entity';
import { DeliveryType, Order, OrderSource, OrderStatus, PaymentChoice } from '../orders/entities/order.entity';
import { PaymentStatus } from '../orders/enums/payment-status.enum';
import { Product } from '../products/entities/product.entity';
import { DeliverySlot } from '../slots/entities/delivery-slot.entity';
import { addDays, weekdayOf } from '../slots/slot-rules';
import { MoneyTransfer, TransferService, TransferStatus } from './entities/money-transfer.entity';
import { MIN_PAYMENT_HOURS, paymentDueAt } from './payment-due';

const url = process.env.BOURA_TEST_DATABASE_URL;
const postgres = url ? describe : describe.skip;
const REFERENCE = '4815162342';
const HOUR = 3_600_000;

describe('échéance d’un paiement d’avance', () => {
  const now = new Date('2030-03-01T10:00:00Z');
  const rules = { paymentHours: 48, prepHours: 3 };

  it('laisse le délai réglé, sans dépasser le début de la préparation', () => {
    expect(paymentDueAt('2030-03-10', '09:00', rules, now)).toEqual(new Date(now.getTime() + 48 * HOUR));
    // Créneau à 09:00 à Tunis le lendemain : la préparation commence à 05:00 UTC
    expect(paymentDueAt('2030-03-02', '09:00', rules, now)).toEqual(new Date('2030-03-02T05:00:00Z'));
  });

  it('ne propose rien quand il reste trop peu de temps pour payer', () => {
    const start = `${String(11 + rules.prepHours + MIN_PAYMENT_HOURS)}:00`;
    expect(paymentDueAt('2030-03-01', start, rules, now)).toEqual(new Date(now.getTime() + MIN_PAYMENT_HOURS * HOUR));
    expect(paymentDueAt('2030-03-01', '14:00', rules, now)).toBeNull();
  });
});

postgres('Paiement d’avance sur PostgreSQL', () => {
  const database = 'boura_prepay_' + randomUUID().replace(/-/g, '').slice(0, 16);
  const environment = process.env;
  const sent: Array<{ method: string; args: unknown[] }> = [];
  const date = addDays(shopDay(), 10);
  let admin: DataSource;
  let app: INestApplication;
  let db: DataSource;
  let entry: import('../orders/order-entry.service').OrderEntryService;
  let lifecycle: import('../orders/order-lifecycle.service').OrderLifecycleService;
  let transfers: import('./transfers.service').TransfersService;
  let payments: import('./payments.service').PaymentsService;
  let jobs: import('../jobs/jobs.service').JobsService;
  let slot: DeliverySlot;
  let product: Product;
  const adminId = randomUUID();

  beforeAll(async () => {
    admin = new DataSource({ type: 'postgres', url });
    await admin.initialize();
    await admin.query(`CREATE DATABASE ${database}`);
    const target = new URL(url!);
    target.pathname = `/${database}`;
    process.env = {
      ...environment, DATABASE_URL: target.toString(), DB_SSL: 'false', JWT_SECRET: 'paiement-secret-de-test',
      ORDERING_ENABLED: 'true', FRONTEND_CLIENT_URL: 'http://localhost:3001', FRONTEND_ADMIN_URL: 'http://localhost:3002',
      SUPABASE_URL: 'http://127.0.0.1:9', SUPABASE_SERVICE_ROLE_KEY: 'paiement', RESEND_API_KEY: 're_paiement',
    };
    const { AppModule } = jest.requireActual<typeof import('../app.module')>('../app.module');
    const { EmailService } = jest.requireActual<typeof import('../email/email.service')>('../email/email.service');
    const { JobsService } = jest.requireActual<typeof import('../jobs/jobs.service')>('../jobs/jobs.service');
    // Les travaux ne partent que quand le test les appelle
    jest.spyOn(JobsService.prototype, 'onApplicationBootstrap').mockImplementation(() => {});
    const record = (method: string) => (...args: unknown[]) => Promise.resolve(void sent.push({ method, args }));
    const module = await Test.createTestingModule({ imports: [AppModule] })
      .overrideProvider(EmailService)
      .useValue(new Proxy({}, { get: (_, key: string | symbol) => (typeof key === 'string' && key.startsWith('send') ? record(key) : undefined) }))
      .compile();
    app = module.createNestApplication({ logger: false });
    await app.init();
    db = app.get(DataSource);
    await db.synchronize();

    const get = <T>(path: string, name: string): T =>
      app.get((jest.requireActual<Record<string, never>>(path))[name]);
    entry = get('../orders/order-entry.service', 'OrderEntryService');
    lifecycle = get('../orders/order-lifecycle.service', 'OrderLifecycleService');
    transfers = get('./transfers.service', 'TransfersService');
    payments = get('./payments.service', 'PaymentsService');
    jobs = app.get(JobsService);

    slot = await db.manager.save(DeliverySlot, { weekday: weekdayOf(date), startTime: '09:00', endTime: '12:00', capacity: 2 });
    product = await db.manager.save(Product, { name: 'Rose', description: '', price: 10, stockQuantity: 100, stockAlertThreshold: 0 });
    await db.query(`INSERT INTO settings (key, value) VALUES ('payment.mandate', 'true'), ('payment.beneficiary', 'Boura'), ('payment.rib', '00 111')`);
  }, 60000);

  afterEach(async () => {
    await db.query(`DELETE FROM jobs`);
    await db.query(`UPDATE orders SET status = 'CANCELLED'`);
    sent.length = 0;
  });

  afterAll(async () => {
    jest.restoreAllMocks();
    await app?.close();
    if (admin?.isInitialized) {
      await admin.query(`DROP DATABASE IF EXISTS ${database} WITH (FORCE)`);
      await admin.destroy();
    }
    process.env = environment;
  });

  const order = (paymentChoice: PaymentChoice) => entry.create({
    clientRequestId: randomUUID(), customerName: 'Marie', customerEmail: 'marie@boura.test',
    customerPhone: '+33612345678', deliveryType: DeliveryType.MAGASIN, deliveryDate: date, slotId: slot.id,
    paymentChoice,
    items: [{
      productType: ProductType.CUSTOM, bouquetName: 'Composition', quantity: 1, unitPrice: 10,
      customComposition: [{ productId: product.id, productName: 'Rose', quantity: 1, unitPrice: 10 }],
    }],
  });
  const reload = (id: string) => db.manager.findOneByOrFail(Order, { id });
  const declare = (created: Order) => transfers.declare(created.orderNumber, {
    token: created.verificationToken, service: TransferService.WESTERN_UNION, reference: REFERENCE, senderName: 'Marie',
  });
  const pendingTransfer = async (orderId: string) =>
    db.manager.findOneByOrFail(MoneyTransfer, { orderId, status: TransferStatus.DECLARED });
  const runDue = async () => {
    while (await jobs.runNext()) { /* jusqu'au dernier travail dû */ }
  };
  /** Ramène l'échéance et ses travaux dans le passé. */
  const expire = async (orderId: string) => {
    const due = new Date(Date.now() - 1000);
    await db.manager.update(Order, orderId, { paymentDueAt: due });
    await db.query(
      `UPDATE jobs SET payload = jsonb_set(payload, '{dueAt}', to_jsonb($1::text)), run_at = now() - interval '1 second'
       WHERE payload->>'orderId' = $2`,
      [due.toISOString(), orderId],
    );
  };

  it('ne propose pas le mandat tant qu’il n’est pas activé, sans gêner le virement', async () => {
    await db.query(`UPDATE settings SET value = 'false' WHERE key = 'payment.mandate'`);
    try {
      await expect(order(PaymentChoice.MONEY_TRANSFER)).rejects.toThrow('mandat');
      await expect(order(PaymentChoice.BANK_TRANSFER)).resolves.toBeDefined();
    } finally {
      await db.query(`UPDATE settings SET value = 'true' WHERE key = 'payment.mandate'`);
    }
  });

  it('réserve la place sans dire « confirmée » tant que rien n’est payé', async () => {
    const created = await order(PaymentChoice.SHOP);
    expect(created.status).toBe(OrderStatus.AWAITING_PAYMENT);
    expect(created.paymentDueAt!.getTime()).toBeGreaterThan(Date.now() + 47 * HOUR);
    await runDue();
    expect(sent.map((mail) => mail.method)).toEqual(['sendOrderReceived']);
    expect(sent[0].args[0]).toMatchObject({
      amounts: { due: 10 }, payment: { method: 'SHOP', shop: 'Boura Midoun', dueAt: created.paymentDueAt },
    });

    await order(PaymentChoice.SHOP);
    await expect(order(PaymentChoice.CASH)).rejects.toThrow('complet');
  });

  it('confirme quand le montant complet est encaissé', async () => {
    const created = await order(PaymentChoice.BANK_TRANSFER);
    await payments.recordPayment(created.id, {
      amount: 10, paymentMethod: PaymentMethod.VIREMENT, paymentStatus: PaymentStatus.PAID,
    }, adminId);
    expect(await reload(created.id)).toMatchObject({ status: OrderStatus.CONFIRMED, paymentStatus: PaymentStatus.PAID });
    await runDue();
    expect(sent.map((mail) => mail.method)).toEqual(['sendOrderConfirmation']);
  });

  it('annule à l’échéance une commande restée sans paiement, et rend la place', async () => {
    const created = await order(PaymentChoice.SHOP);
    await order(PaymentChoice.SHOP);
    await expire(created.id);
    await runDue();
    expect((await reload(created.id)).status).toBe(OrderStatus.CANCELLED);
    await expect(order(PaymentChoice.CASH)).resolves.toBeDefined();
  });

  it('n’écrit qu’un encaissement quand la même saisie est renvoyée, même en même temps', async () => {
    const created = await order(PaymentChoice.BANK_TRANSFER);
    const entered = {
      requestId: randomUUID(), amount: 4, paymentMethod: PaymentMethod.VIREMENT, paymentStatus: PaymentStatus.PARTIAL,
    };
    const [first, second] = await Promise.all([
      payments.recordPayment(created.id, entered, adminId), payments.recordPayment(created.id, entered, adminId),
    ]);
    expect(second.id).toBe(first.id);
    expect(await db.manager.countBy(OrderPayment, { orderId: created.id })).toBe(1);
    expect((await reload(created.id)).paidAmount).toBe(4);
    await expect(payments.recordPayment(created.id, { ...entered, amount: 5 }, adminId)).rejects.toThrow('déjà servi');

    // La saisie qui solde se renvoie aussi, après la confirmation
    const last = { ...entered, requestId: randomUUID(), amount: 6, paymentStatus: PaymentStatus.PAID };
    const settled = await payments.recordPayment(created.id, last, adminId);
    expect((await payments.recordPayment(created.id, last, adminId)).id).toBe(settled.id);
  });

  it('plafonne l’acompte dès que le prix est connu, et signale sinon le trop-perçu à la confirmation', async () => {
    const draft = () => entry.createDraft({
      customerName: 'Ali', customerPhone: '+21620000000', deliveryType: DeliveryType.MAGASIN, deliveryDate: date,
      orderSource: OrderSource.MAGASIN,
    }, adminId);
    const line = {
      productType: ProductType.CUSTOM, bouquetName: 'Composition', quantity: 1, unitPrice: 60,
      customComposition: [{ productId: product.id, productName: 'Rose', quantity: 1, unitPrice: 60 }],
    };

    // Prix annoncé à la saisie : le total le porte, même sans article enregistré
    const priced = await draft();
    await db.manager.update(Order, priced.id, { totalAmount: 60, finalAmount: 60 });
    await expect(payments.recordDeposit(priced.id, { amount: 5000 }, adminId)).rejects.toThrow('60.00 TND');

    // Sans prix : rien à comparer à la saisie, la confirmation rattrape l'écart
    const open = await draft();
    await payments.recordDeposit(open.id, { amount: 500 }, adminId);
    await entry.confirmDraftWithItems(open.id, {
      items: [line], paymentAmount: 0, paymentStatus: PaymentStatus.PAID, paymentMethod: PaymentMethod.CASH,
    }, adminId);
    expect(await reload(open.id)).toMatchObject({
      status: OrderStatus.CONFIRMED, finalAmount: 60, paidAmount: 500, refundPending: true,
    });
  });

  it('refuse de rejouer une saisie sur une autre caisse', async () => {
    const created = await order(PaymentChoice.BANK_TRANSFER);
    const entered = {
      requestId: randomUUID(), shop: Shop.MIDOUN, amount: 4,
      paymentMethod: PaymentMethod.VIREMENT, paymentStatus: PaymentStatus.PARTIAL,
    };
    await payments.recordPayment(created.id, entered, adminId);
    await expect(payments.recordPayment(created.id, { ...entered, shop: Shop.HOUMT_SOUK }, adminId))
      .rejects.toThrow('caisse de Midoun');
  });

  it('ne change le compte qu’avec le mot de passe, le note et prévient la boutique', async () => {
    const details = app.get(PaymentDetailsService);
    await db.manager.save(User, {
      id: adminId, email: 'gerant@boura.test', name: 'Gérant', passwordHash: await bcrypt.hash('Motdepasse-1!', 4),
    });
    await expect(details.update({ rib: '00 222' }, adminId)).rejects.toThrow('mot de passe');
    await expect(details.update({ rib: '00 222', currentPassword: 'faux' }, adminId)).rejects.toThrow('incorrect');
    expect((await details.get()).rib).toBe('00 111');
    // Rien ne change : rien n'est demandé
    await expect(details.update({ rib: '00 111', mandate: true }, adminId)).resolves.toBeDefined();
    expect(await db.manager.count(PaymentDetailsChange)).toBe(0);

    await details.update({ rib: '00 222', currentPassword: 'Motdepasse-1!' }, adminId);
    expect((await details.get()).rib).toBe('00 222');
    expect(await db.manager.find(PaymentDetailsChange)).toEqual([
      expect.objectContaining({ changedBy: adminId, previous: { rib: '00 111' }, next: { rib: '00 222' } }),
    ]);
    await runDue();
    expect(sent.map((mail) => mail.method)).toEqual(['sendPaymentDetailsChanged']);
    expect(sent[0].args[0]).toMatchObject({
      author: 'Gérant <gerant@boura.test>', changes: [{ label: 'RIB', previous: '00 111', next: '00 222' }],
    });
  });

  it('n’annule jamais seul un paiement déclaré : l’équipe est alertée', async () => {
    const created = await order(PaymentChoice.MONEY_TRANSFER);
    await declare(created);
    await expire(created.id);
    await runDue();
    expect((await reload(created.id)).status).toBe(OrderStatus.AWAITING_PAYMENT);
    expect(await db.manager.countBy(Notification, { type: NotificationType.PAYMENT_OVERDUE })).toBe(1);
  });

  it('départage le mandat saisi au moment de l’échéance', async () => {
    const created = await order(PaymentChoice.MONEY_TRANSFER);
    await expire(created.id);
    await Promise.allSettled([runDue(), declare(created)]);
    const { status } = await reload(created.id);
    const declared = await db.manager.countBy(MoneyTransfer, { orderId: created.id });
    // Annulée sans mandat, ou en attente avec le mandat : jamais les deux à la fois
    expect([[OrderStatus.CANCELLED, 0], [OrderStatus.AWAITING_PAYMENT, 1]]).toContainEqual([status, declared]);
  });

  it('encaisse un mandat une seule fois, confirme et ne garde que la fin de la référence', async () => {
    const created = await order(PaymentChoice.MONEY_TRANSFER);
    await declare(created);
    const { id } = await pendingTransfer(created.id);
    const results = await Promise.allSettled([
      transfers.collect(created.id, id, { amount: 10 }, adminId),
      transfers.collect(created.id, id, { amount: 10 }, adminId),
    ]);
    expect(results.map((result) => result.status).sort()).toEqual(['fulfilled', 'rejected']);
    expect(await reload(created.id)).toMatchObject({ status: OrderStatus.CONFIRMED, paidAmount: 10 });
    expect((await db.manager.findOneByOrFail(MoneyTransfer, { id })).reference).toBe('••••2342');
  });

  it('laisse en attente un montant insuffisant, et garde à rendre un trop-perçu', async () => {
    const short = await order(PaymentChoice.MONEY_TRANSFER);
    await declare(short);
    await transfers.collect(short.id, (await pendingTransfer(short.id)).id, { amount: 6 }, adminId);
    expect(await reload(short.id)).toMatchObject({
      status: OrderStatus.AWAITING_PAYMENT, paymentStatus: PaymentStatus.PARTIAL, paidAmount: 6,
    });

    const over = await order(PaymentChoice.MONEY_TRANSFER);
    await declare(over);
    await transfers.collect(over.id, (await pendingTransfer(over.id)).id, { amount: 12.5 }, adminId);
    expect(await reload(over.id)).toMatchObject({ status: OrderStatus.CONFIRMED, refundPending: true });
    const refund = { reason: 'Trop-perçu', requestId: randomUUID() };
    await expect(payments.refund(over.id, { ...refund, amount: 3 }, adminId)).rejects.toThrow('trop-perçu');
    await payments.refund(over.id, { ...refund, amount: 2.5 }, adminId);
    expect(await reload(over.id)).toMatchObject({ refundPending: false, refundedAmount: 2.5 });
  });

  it('donne un nouveau délai quand l’agence refuse la référence', async () => {
    const created = await order(PaymentChoice.MONEY_TRANSFER);
    await declare(created);
    await db.manager.update(Order, created.id, { paymentDueAt: new Date(Date.now() + HOUR) });
    await transfers.reject(created.id, (await pendingTransfer(created.id)).id, 'Référence inconnue', adminId);
    expect((await reload(created.id)).paymentDueAt!.getTime()).toBeGreaterThan(Date.now() + 47 * HOUR);
    await runDue();
    expect(sent.map((mail) => (mail.args[0] as { kind: string }).kind)).toContain('REJECTED');
    await expect(declare(created)).resolves.toBeUndefined();
  });

  it('refuse le paiement à la remise d’un cadeau livré, et un virement sans RIB', async () => {
    await db.query(`DELETE FROM settings WHERE key = 'payment.rib'`);
    await expect(order(PaymentChoice.BANK_TRANSFER)).rejects.toThrow('virement');
    await db.query(`INSERT INTO settings (key, value) VALUES ('payment.rib', '00 111')`);
  });

  it('donne l’IBAN avec le virement, et le retire quand il est vide', async () => {
    const created = await order(PaymentChoice.BANK_TRANSFER);
    const info = () => transfers.paymentInfo(created.orderNumber, created.verificationToken);
    await db.query(`INSERT INTO settings (key, value) VALUES ('payment.iban', 'TN59 0000')`);
    await runDue();
    expect(await info()).toMatchObject({ rib: '00 111', iban: 'TN59 0000' });
    expect(sent[0].args[0]).toMatchObject({ payment: { method: 'BANK_TRANSFER', rib: '00 111', iban: 'TN59 0000' } });

    await db.query(`DELETE FROM settings WHERE key = 'payment.iban'`);
    expect(await info()).toMatchObject({ rib: '00 111' });
    expect(await info()).not.toHaveProperty('iban');
  });

  it('ne laisse sortir la référence ni dans le suivi, ni dans les e-mails, alertes ou travaux', async () => {
    const created = await order(PaymentChoice.MONEY_TRANSFER);
    await declare(created);
    await expire(created.id);
    await runDue();
    const seen = JSON.stringify({
      info: await transfers.paymentInfo(created.orderNumber, created.verificationToken),
      sent,
      alerts: await db.manager.find(Notification),
      jobs: await db.query(`SELECT * FROM jobs`),
      order: await lifecycle.updateStatus(created.id, { status: OrderStatus.CONFIRMED }, adminId),
    });
    expect(seen).not.toContain(REFERENCE);
    await expect(transfers.paymentInfo(created.orderNumber, 'faux')).rejects.toThrow('introuvable');
    expect((await db.manager.findBy(Notification, {})).length).toBeGreaterThan(0);
  });
});
