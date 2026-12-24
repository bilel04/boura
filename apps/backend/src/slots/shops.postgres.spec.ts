import { Test } from '@nestjs/testing';
import type { NestExpressApplication } from '@nestjs/platform-express';
import * as bcrypt from 'bcryptjs';
import { randomUUID } from 'node:crypto';
import type { AddressInfo } from 'node:net';
import { DataSource } from 'typeorm';
import { shopDay } from '../common/shop-day';
import { addDays, weekdayOf } from '../slots/slot-rules';

/* eslint-disable @typescript-eslint/no-unsafe-assignment, @typescript-eslint/no-unsafe-member-access, @typescript-eslint/no-unsafe-return */

const url = process.env.BOURA_TEST_DATABASE_URL;
const ADMIN_URL = 'http://admin.boura.test';
const SHOP_URL = 'http://boura.test';
const PASSWORD = 'Motdepasse-1!';

(url ? describe : describe.skip)('Deux boutiques : créneaux, zones et caisses', () => {
  const database = `boura_shops_${randomUUID().replaceAll('-', '')}`;
  const environment = { ...process.env };
  const day = addDays(shopDay(), 7);
  let admin: DataSource;
  let app: NestExpressApplication;
  let db: DataSource;
  let base: string;
  let cookie: string;
  let midoun: string;
  let houmtSouk: string;

  async function call(method: string, path: string, body?: unknown, anonymous = false) {
    const response = await fetch(`${base}/api${path}`, {
      method,
      headers: {
        origin: anonymous ? SHOP_URL : ADMIN_URL,
        ...(!anonymous && { cookie }),
        ...(body !== undefined && { 'content-type': 'application/json' }),
      },
      body: body === undefined ? undefined : JSON.stringify(body),
    });
    const text = await response.text();
    return { status: response.status, body: text ? JSON.parse(text) : undefined };
  }

  const slot = async (shop: string, startTime = '09:00', endTime = '11:00') =>
    (await call('POST', '/admin/slots', { shop, weekday: weekdayOf(day), startTime, endTime, capacity: 5 })).body.id as string;

  const draft = (slotId: string, extra: object = {}) => call('POST', '/admin/orders/draft', {
    customerName: 'Amal', customerPhone: '+21620000000', orderSource: 'PHONE',
    deliveryType: 'MAGASIN', deliveryDate: day, slotId, ...extra,
  });

  const openHoumtSouk = () => call('PATCH', '/admin/shop-info', {
    houmtSoukActive: 'true', houmtSoukAddress: 'Rue du Port, Houmt Souk', houmtSoukPhone: '20 000 000',
  });

  const publicSlots = async (query: string) =>
    (await call('GET', `/slots?from=${day}&to=${day}&quantity=1&${query}`, undefined, true)).body
      .map((one: any) => one.slotId) as string[];

  beforeAll(async () => {
    admin = new DataSource({ type: 'postgres', url });
    await admin.initialize();
    await admin.query(`CREATE DATABASE ${database}`);
    const target = new URL(url!);
    target.pathname = `/${database}`;

    process.env = {
      ...environment,
      DATABASE_URL: target.toString(),
      DB_SSL: 'false',
      JWT_SECRET: 'shops-secret-de-test',
      FRONTEND_CLIENT_URL: SHOP_URL,
      FRONTEND_ADMIN_URL: ADMIN_URL,
      SUPABASE_URL: 'http://127.0.0.1:9',
      SUPABASE_SERVICE_ROLE_KEY: 'shops',
      RESEND_API_KEY: 're_shops',
    };
    // Chargés après la configuration : la connexion est lue à l'importation
    const { AppModule } = jest.requireActual<typeof import('../app.module')>('../app.module');
    const { setupApp } = jest.requireActual<typeof import('../app.setup')>('../app.setup');
    const module = await Test.createTestingModule({ imports: [AppModule] })
      .compile();

    app = module.createNestApplication<NestExpressApplication>({ logger: false });
    setupApp(app, [ADMIN_URL, SHOP_URL]);
    await app.listen(0, '127.0.0.1');
    base = `http://127.0.0.1:${(app.getHttpServer().address() as AddressInfo).port}`;
    db = app.get(DataSource);
    await db.synchronize();
  }, 60000);

  beforeEach(async () => {
    await db.query('TRUNCATE users, sessions, orders, delivery_slots, delivery_zones, closed_dates, settings CASCADE');
    const email = `${randomUUID()}@boura.test`;
    await db.query(`INSERT INTO users (email, password_hash, name, role) VALUES ($1, $2, 'Admin', 'ADMIN')`, [email, await bcrypt.hash(PASSWORD, 4)]);
    const login = await fetch(`${base}/api/auth/login`, {
      method: 'POST', headers: { origin: ADMIN_URL, 'content-type': 'application/json' },
      body: JSON.stringify({ email, password: PASSWORD }),
    });
    cookie = (login.headers.get('set-cookie') ?? '').split(';')[0];
    midoun = await slot('MIDOUN');
    houmtSouk = await slot('HOUMT_SOUK');
  });

  afterAll(async () => {
    await app?.close();
    if (admin?.isInitialized) {
      await admin.query(`DROP DATABASE IF EXISTS ${database} WITH (FORCE)`);
      await admin.destroy();
    }
    process.env = environment;
  });

  it('compte les places par boutique, même sous 30 demandes simultanées', async () => {
    const results = await Promise.all(Array.from({ length: 30 }, (_, i) => draft(i % 2 ? midoun : houmtSouk)));

    expect(results.filter(({ status }) => status === 201)).toHaveLength(10);
    expect(results.filter(({ status }) => status === 409)).toHaveLength(20);
    const shops = await db.query('SELECT shop, count(*)::int AS n FROM orders GROUP BY shop ORDER BY shop');
    expect(shops).toEqual([{ shop: 'HOUMT_SOUK', n: 5 }, { shop: 'MIDOUN', n: 5 }]);
  }, 30000);

  it('ferme une boutique sans fermer l’autre', async () => {
    await call('POST', '/admin/slots/closures', { date: day, shop: 'MIDOUN' });

    expect((await draft(midoun)).status).toBe(409);
    expect((await draft(houmtSouk)).status).toBe(201);
    // Le site, lui aussi, garde les créneaux de l'autre boutique
    await openHoumtSouk();
    expect(await publicSlots('type=MAGASIN&shop=HOUMT_SOUK')).toEqual([houmtSouk]);
    expect(await publicSlots('type=MAGASIN')).toEqual([]);
    await call('DELETE', `/admin/slots/closures/${day}?shop=MIDOUN`);
    expect((await draft(midoun)).status).toBe(201);
  });

  it('ne propose Houmt Souk au site qu’une fois activée avec ses coordonnées', async () => {
    await call('POST', '/delivery-zones', { name: 'Houmt Souk centre', price: 8, shop: 'HOUMT_SOUK' });
    const zones = async () => (await call('GET', '/delivery-zones', undefined, true)).body.map((z: any) => z.name);
    const delivery = `type=LIVRAISON&zone=${encodeURIComponent('Houmt Souk centre')}`;

    expect((await call('PATCH', '/admin/shop-info', { houmtSoukActive: 'true' })).status).toBe(400);
    expect(await publicSlots('type=MAGASIN&shop=HOUMT_SOUK')).toEqual([]);
    expect(await publicSlots(delivery)).toEqual([]);
    expect(await publicSlots('type=MAGASIN')).toEqual([midoun]);
    expect(await zones()).toEqual([]);

    expect((await openHoumtSouk()).status).toBe(200);
    expect(await publicSlots('type=MAGASIN&shop=HOUMT_SOUK')).toEqual([houmtSouk]);
    expect(await publicSlots(delivery)).toEqual([houmtSouk]);
    expect(await zones()).toEqual(['Houmt Souk centre']);
  });

  it('attribue la commande à la boutique du créneau, et la déplace avec lui', async () => {
    const order = (await draft(houmtSouk)).body;
    expect(order.shop).toBe('HOUMT_SOUK');

    const moved = await call('PATCH', `/admin/orders/${order.id}/schedule`, { deliveryDate: day, slotId: midoun });

    expect(moved.body.shop).toBe('MIDOUN');
    const [calendar] = (await call('GET', `/admin/slots/calendar?from=${day}&to=${day}&shop=HOUMT_SOUK`)).body;
    expect(calendar.slots[0].taken).toBe(0);
  });

  it('refuse un créneau d’une autre boutique que celle annoncée', async () => {
    await call('POST', '/delivery-zones', { name: 'Port', price: 8, shop: 'HOUMT_SOUK' });
    const delivery = { deliveryType: 'LIVRAISON', deliveryZone: 'Port' };

    expect((await draft(midoun, delivery)).status).toBe(400);
    expect((await draft(midoun, { shop: 'HOUMT_SOUK' })).status).toBe(400);
    expect((await draft(midoun, { ...delivery, shop: 'MIDOUN' })).body.shop).toBe('MIDOUN');
  });

  it('active la semaine type de Houmt Souk avec la boutique, sans revenir sur un choix', async () => {
    const active = async () =>
      (await db.query(`SELECT is_active FROM delivery_slots WHERE shop = 'HOUMT_SOUK' ORDER BY start_time`))
        .map((row: any) => row.is_active);
    await db.query(`UPDATE delivery_slots SET is_active = false WHERE shop = 'HOUMT_SOUK'`);

    await openHoumtSouk();
    expect(await active()).toEqual([true]);

    await slot('HOUMT_SOUK', '14:00', '16:00');
    await db.query(`UPDATE delivery_slots SET is_active = false WHERE id = $1`, [houmtSouk]);
    await openHoumtSouk();
    expect(await active()).toEqual([false, true]);
  });

  it('signale un remboursement renvoyé vers une autre caisse', async () => {
    const order = (await draft(midoun)).body;
    await call('POST', `/admin/orders/${order.id}/payments/deposit`, { amount: 30 });
    await db.query(`UPDATE orders SET status = 'CANCELLED' WHERE id = $1`, [order.id]);
    const refund = { amount: 10, reason: 'Geste', requestId: randomUUID() };
    const send = (shop: string) => call('POST', `/admin/orders/${order.id}/refunds`, { ...refund, shop });

    expect((await send('MIDOUN')).status).toBe(201);
    expect((await send('MIDOUN')).status).toBe(201);
    expect((await send('HOUMT_SOUK')).status).toBe(409);
  });

  it('annonce le délai de paiement et l’échéance d’un créneau', async () => {
    const options = async (query = '') => (await call('GET', `/payment-options${query}`, undefined, true)).body;

    expect(await options()).toEqual({ bankTransfer: false, moneyTransfer: false, paymentHours: expect.any(Number) });
    const { dueAt, paymentHours } = await options(`?date=${day}&slotId=${midoun}`);
    expect(new Date(dueAt).getTime()).toBeLessThanOrEqual(Date.now() + paymentHours * 3_600_000);
  });

  it('liste les commandes d’un jour avant de le fermer, sans rien écrire', async () => {
    const kept = (await draft(midoun, { customerName: 'Sonia' })).body;
    const cancelled = (await draft(midoun)).body;
    await db.query(`UPDATE orders SET status = 'CANCELLED' WHERE id = $1`, [cancelled.id]);
    const other = (await draft(houmtSouk)).body;
    const ids = async (query = '') =>
      (await call('GET', `/admin/slots/closures/${day}/orders${query}`)).body.map((one: any) => one.id) as string[];

    expect(await ids('?shop=MIDOUN')).toContain(kept.id);
    expect(await ids('?shop=MIDOUN')).not.toContain(cancelled.id);
    expect(await ids('?shop=MIDOUN')).not.toContain(other.id);
    expect(await ids()).toEqual(expect.arrayContaining([kept.id, other.id]));
    expect((await call('GET', `/admin/slots/closures/${day}/orders`, undefined, true)).status).toBe(401);
    expect((await call('GET', '/admin/slots/closures/demain/orders')).status).toBe(400);
    // Rien n'est fermé par la lecture
    expect(await publicSlots('type=MAGASIN&shop=MIDOUN')).toContain(midoun);
  });

  it('tient une caisse par boutique, remboursement depuis l’autre compris', async () => {
    const order = (await draft(midoun)).body;
    await call('POST', `/admin/orders/${order.id}/payments/deposit`, { amount: 30 });
    await call('POST', `/admin/orders/${order.id}/payments/deposit`, { amount: 20, shop: 'HOUMT_SOUK' });
    await call('PATCH', `/admin/orders/${order.id}/status`, {
      status: 'CANCELLED', refundChoice: 'NOW', refundReason: 'Client absent', refundAmount: 50, refundShop: 'HOUMT_SOUK',
    });

    const journal = (await call('GET', '/admin/orders/daily-payments')).body;

    expect(journal.cashBoxes).toEqual([
      { shop: 'MIDOUN', cashIn: 30, refunded: 0, netCash: 30 },
      { shop: 'HOUMT_SOUK', cashIn: 20, refunded: 50, netCash: -30 },
    ]);
    expect(journal.netCash).toBe(0);
  });
});
