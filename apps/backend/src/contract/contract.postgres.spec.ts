// Les réponses sont lues sans type : c'est la comparaison au contrat qui les vérifie
/* eslint-disable @typescript-eslint/no-unsafe-assignment, @typescript-eslint/no-unsafe-member-access,
   @typescript-eslint/no-unsafe-argument, @typescript-eslint/no-unsafe-call, @typescript-eslint/no-unsafe-return */
import 'reflect-metadata';
import { randomUUID } from 'node:crypto';
import type { AddressInfo } from 'node:net';
import type { NestExpressApplication } from '@nestjs/platform-express';
import { Test } from '@nestjs/testing';
import * as bcrypt from 'bcryptjs';
import { DataSource } from 'typeorm';
import { document, mismatches, responseSchema } from './openapi.fixture';
import { createSecuredDatabase } from '../database/secured-database.fixture';
import { shopDay } from '../common/shop-day';
import { addDays, weekdayOf } from '../slots/slot-rules';

const url = process.env.BOURA_TEST_DATABASE_URL;
const ADMIN_URL = 'http://localhost:3002';
const postgres = url ? describe : describe.skip;

type Json = any;

/**
 * La vraie application, sous le compte `boura_api` d'une base jetable : chaque réponse est comparée à la
 * description publiée. Un champ renommé, oublié ou en trop fait échouer.
 */
postgres('Contrat : réponses réelles sur PostgreSQL', () => {
  const database = 'boura_contract_' + randomUUID().replace(/-/g, '').slice(0, 16);
  const environment = process.env;
  let admin: DataSource;
  let app: NestExpressApplication;
  let base: string;
  let cookie: string | undefined;
  const verified = new Set<string>();

  async function call(method: string, route: string, options: {
    params?: Record<string, string>; query?: string; headers?: Record<string, string>; body?: unknown; anonymous?: boolean; status?: number;
  } = {}): Promise<Json> {
    const operation = document.paths['/api' + route]?.[method.toLowerCase()];
    expect([route, operation !== undefined]).toEqual([route, true]);

    const path = route.replace(/\{(\w+)\}/g, (_, name: string) => options.params![name]);
    const response = await fetch(`${base}/api${path}${options.query ?? ''}`, {
      method,
      headers: {
        origin: ADMIN_URL,
        ...options.headers,
        ...(cookie && !options.anonymous && { cookie }),
        ...(options.body !== undefined && { 'content-type': 'application/json' }),
      },
      body: options.body === undefined ? undefined : JSON.stringify(options.body),
    });
    const text = await response.text();
    const session = /boura_session=[\w-]+/.exec(response.headers.get('set-cookie') ?? '');
    if (session) cookie = session[0];
    if (options.status) {
      expect([route, response.status]).toEqual([route, options.status]);
    } else if (!response.ok) {
      throw new Error(`${method} ${path} → ${response.status} ${text}`);
    }

    const schema = responseSchema(operation);
    if (!response.ok || !schema) return undefined;
    const body: Json = JSON.parse(text);
    const errors = mismatches(schema, body).map((error) => `${method} ${route} ${error}`);
    expect(errors).toEqual([]);
    verified.add(`${method} ${route}`);
    return body;
  }

  beforeAll(async () => {
    admin = new DataSource({ type: 'postgres', url });
    await admin.initialize();
    // L'application tourne avec le compte limité de production, sur le schéma des migrations
    const { apiUrl } = await createSecuredDatabase(url!, database);

    process.env = {
      ...environment,
      DATABASE_URL: apiUrl,
      DB_SSL: 'false',
      JWT_SECRET: 'contrat-secret-de-test',
      ORDERING_ENABLED: 'true',
      FRONTEND_CLIENT_URL: 'http://localhost:3001',
      FRONTEND_ADMIN_URL: ADMIN_URL,
      SUPABASE_URL: 'http://127.0.0.1:9',
      SUPABASE_SERVICE_ROLE_KEY: 'contrat',
      RESEND_API_KEY: 're_contrat',
      POPULARITY_MIN_ORDERS: '0',
      // Tout le parcours avec les jetons de suivi chiffrés
      TRACKING_TOKEN_KEY: '5a'.repeat(32),
      TRACKING_TOKEN_ENCRYPT: 'true',
    };
    // Chargés après la configuration : la connexion est lue à l'importation
    const { AppModule } = jest.requireActual<typeof import('../app.module')>('../app.module');
    const { setupApp } = jest.requireActual<typeof import('../app.setup')>('../app.setup');
    const { EmailService } = jest.requireActual<typeof import('../email/email.service')>('../email/email.service');
    const silent = () => Promise.resolve();

    const module = await Test.createTestingModule({ imports: [AppModule] })
      .overrideProvider(EmailService)
      .useValue(new Proxy({}, { get: (_, key) => (key === 'then' ? undefined : silent) }))
      .compile();

    app = module.createNestApplication<NestExpressApplication>({ logger: false });
    setupApp(app, []);
    await app.listen(0, '127.0.0.1');
    base = `http://127.0.0.1:${(app.getHttpServer().address() as AddressInfo).port}`;

    const db = app.get(DataSource);
    // Le parcours part d'une base vide : sans les données de départ des migrations
    await db.query('DELETE FROM colors');
    await db.query('DELETE FROM delivery_slots');
    await db.query(
      `INSERT INTO users (email, password_hash, name, role) VALUES ($1, $2, 'Gérant', 'ADMIN')`,
      ['gerant@boura.test', await bcrypt.hash('Motdepasse-1!', 4)],
    );
  }, 60000);

  afterAll(async () => {
    await app?.close();
    if (admin?.isInitialized) {
      await admin.query(`DROP DATABASE IF EXISTS ${database} WITH (FORCE)`);
      await admin.destroy();
    }
    process.env = environment;
  });

  it('répond partout comme le décrit openapi.json', async () => {
    await call('POST', '/auth/login', {
      body: { email: 'gerant@boura.test', password: 'Motdepasse-1!' },
    });
    const me = await call('GET', '/auth/me');
    await call('GET', '/health', { anonymous: true });

    // ── Comptes ──
    const user = await call('POST', '/admin/users', {
      body: { email: 'fleuriste@boura.test', password: 'Motdepasse-12!', name: 'Fleuriste', role: 'FLEURISTE' },
    });
    await call('GET', '/admin/users');
    await call('GET', '/admin/users/{id}', { params: { id: me.id } });
    await call('PATCH', '/admin/users/{id}', { params: { id: user.id }, body: { name: 'Fleuriste 2' } });

    // ── Catalogue ──
    await call('GET', '/admin/products/units');
    await call('POST', '/admin/products/units', { body: { name: 'Mètre' } });
    await call('DELETE', '/admin/products/units/{unit}', { params: { unit: 'M%C3%A8tre' } });
    const category = await call('POST', '/admin/categories', {
      body: { name: 'Anniversaire', description: 'Pour un anniversaire' },
    });
    const emptyCategory = await call('POST', '/admin/categories', { body: { name: 'Sans bouquet' } });
    const color = await call('POST', '/admin/colors', { body: { name: 'Rouge', hex: '#CC0000' } });
    const zone = await call('POST', '/delivery-zones', { body: { name: 'Midoun', price: 7 } });
    const product = await call('POST', '/admin/products', {
      body: { name: 'Rose', price: 2.5, stockQuantity: 200, maxStock: 500, unit: 'TIGE' },
    });
    const scarce = await call('POST', '/admin/products', {
      body: { name: 'Lys', price: 4, stockQuantity: 12, maxStock: 100, stockAlertThreshold: 11 },
    });
    const bouquet = await call('POST', '/admin/bouquets', {
      body: {
        categoryId: category.id, name: 'Douceur', description: 'Roses rouges du jour', isFeatured: true,
        sameDayDelivery: true, colorIds: [color.id], compositions: [{ productId: product.id, quantity: 5 }],
        images: { main: 'https://images.boura.test/douceur.jpg' },
      },
    });
    await call('PATCH', '/admin/bouquets/{id}', {
      params: { id: bouquet.id }, body: { price: 30, compareAtPrice: 35, badge: 'Vase offert' },
    });
    await call('POST', '/admin/bouquets/{id}/compositions', {
      params: { id: bouquet.id }, body: { productId: scarce.id, quantity: 1 },
    });

    // Sortie de stock sous le seuil : mouvement et alerte
    await call('PATCH', '/admin/products/{id}/stock', {
      params: { id: scarce.id }, body: { quantity: 2, operation: 'SUBTRACT', reason: 'Fanées' },
    });
    await call('PATCH', '/admin/products/{id}', { params: { id: product.id }, body: { description: 'Tige longue' } });
    await call('GET', '/admin/products');
    await call('GET', '/admin/products', { query: '?page=1&limit=10' });
    await call('GET', '/admin/products/low-stock');
    await call('GET', '/admin/products/stats');
    await call('GET', '/admin/products/{id}', { params: { id: product.id } });
    await call('GET', '/admin/products/{id}/movements', { params: { id: scarce.id } });

    // Retour au-dessus du seuil : un bouquet en rupture ne se commande pas en ligne, et
    // les ventes qui suivent repassent sous le seuil (alerte)
    await call('PATCH', '/admin/products/{id}/stock', {
      params: { id: scarce.id }, body: { quantity: 2, operation: 'ADD', reason: 'Arrivage' },
    });
    // Ni prix saisi ni composition : la réponse n'a pas de prix à donner
    const unpriced = await call('POST', '/admin/bouquets', {
      body: { categoryId: category.id, name: 'Sans prix', description: 'Prix donné en boutique', isFeatured: true },
    });
    await call('GET', '/admin/bouquets/search', { query: '?q=Sans' });
    await call('GET', '/bouquets/slug/{slug}', { anonymous: true, params: { slug: unpriced.slug } });
    await call('GET', '/bouquets/{id}/price', { anonymous: true, params: { id: unpriced.id } });

    // ── Commandes ──
    // ── Créneaux ──
    const deliveryDate = addDays(shopDay(), 2);
    const slot = await call('POST', '/admin/slots', {
      body: { weekday: weekdayOf(deliveryDate), startTime: '09:00', endTime: '12:00', capacity: 50 },
    });
    await call('PATCH', '/admin/slots/{id}', { params: { id: slot.id }, body: { capacity: 60 } });
    await call('PUT', '/admin/slots/{id}/days/{date}', {
      params: { id: slot.id, date: deliveryDate }, body: { capacity: 40, note: 'Fête' },
    });
    await call('POST', '/admin/slots/closures', { body: { date: addDays(deliveryDate, 7) } });
    await call('DELETE', '/admin/slots/closures/{date}', { params: { date: addDays(deliveryDate, 7) } });
    await call('GET', '/admin/slots');
    await call('GET', '/admin/slots/calendar', { query: `?from=${deliveryDate}&to=${deliveryDate}` });
    await call('GET', '/admin/delivery-zones');

    const customer = { customerName: 'Amal Test', customerPhone: '22123456', deliveryDate };
    const delivery = { deliveryType: 'LIVRAISON', deliveryZone: 'Midoun', deliveryAddress: '1 rue des Roses' };
    const line = { productType: 'BOUQUET', bouquetId: bouquet.id, bouquetName: 'Douceur', quantity: 1, unitPrice: 30 };
    const custom = {
      productType: 'CUSTOM', bouquetName: 'Sur mesure', quantity: 1, unitPrice: 5,
      customComposition: [{ productId: product.id, productName: 'Rose', quantity: 2, unitPrice: 2.5 }],
    };

    const online = await call('POST', '/orders', {
      anonymous: true,
      body: { ...customer, slotId: slot.id, clientRequestId: randomUUID(), ...delivery, customerEmail: 'amal@boura.test', items: [line, custom] },
    });
    // Retrait au magasin, comme l'envoie le site : ni zone ni adresse
    await call('POST', '/orders', {
      anonymous: true,
      body: { ...customer, slotId: slot.id, clientRequestId: randomUUID(), deliveryType: 'MAGASIN', shop: 'MIDOUN', customerEmail: 'retrait@boura.test', items: [line] },
    });
    const draft = await call('POST', '/admin/orders/draft', {
      body: { ...customer, ...delivery, orderSource: 'PHONE', notes: 'Cliente fidèle' },
    });
    await call('POST', '/admin/orders/{orderId}/payments/deposit', {
      params: { orderId: draft.id }, body: { amount: 10, notes: 'Acompte' },
    });
    await call('POST', '/admin/orders/{id}/confirm-with-items', {
      params: { id: draft.id }, body: { items: [line], paymentAmount: 0, paymentStatus: 'PENDING' },
    });
    const walkIn = await call('POST', '/admin/orders/walk-in', {
      body: {
        customerName: 'Passage', customerPhone: '22000000', deliveryType: 'MAGASIN', deliveryDate: '2030-01-15',
        orderSource: 'MAGASIN', items: [line], paymentAmount: 30, paymentStatus: 'PAID',
      },
    });
    await call('PATCH', '/admin/orders/{id}/schedule', {
      params: { id: walkIn.id }, body: { deliveryDate, slotId: slot.id },
    });
    await call('POST', '/admin/orders/{id}/discount', {
      params: { id: online.id }, body: { discountAmount: 2, discountNotes: 'Geste' },
    });
    await call('POST', '/admin/orders/{orderId}/payments', {
      params: { orderId: online.id }, body: { amount: 5, paymentMethod: 'CASH', paymentStatus: 'PARTIAL' },
    });
    await call('PATCH', '/admin/orders/{id}/status', {
      params: { id: online.id }, body: { status: 'CONFIRMED', notes: 'Au téléphone' },
    });
    await call('PATCH', '/admin/orders/{id}/status', {
      params: { id: online.id }, body: { status: 'CANCELLED', refundChoice: 'LATER', refundReason: 'Client absent' },
    });
    const refund = await call('POST', '/admin/orders/{orderId}/refunds', {
      params: { orderId: online.id },
      body: { amount: 2, reason: 'Geste', handedTo: 'Un proche', requestId: '6f0c5a1e-8a53-4c59-9d1c-2a2b8f9a0c11' },
    });
    await call('POST', '/admin/orders/{orderId}/refunds/{refundId}/void', {
      params: { orderId: online.id, refundId: refund.id }, body: { reason: 'Erreur de saisie' },
    });
    await call('GET', '/admin/orders/{orderId}/refunds', { params: { orderId: online.id } });
    await call('POST', '/admin/orders/{orderId}/refunds/close', {
      params: { orderId: online.id }, body: { reason: 'Accord' },
    });
    await call('GET', '/admin/orders', { query: '?refundPending=true' });

    // ── Paiement d'avance par mandat ──
    await call('PATCH', '/admin/payment-details', { body: { beneficiary: 'Boura SARL', rib: '00 000 0000000000000 00', mandate: true, currentPassword: 'Motdepasse-1!' } });
    await call('GET', '/admin/payment-details');
    await call('GET', '/payment-options');
    const prepaid = await call('POST', '/orders', {
      anonymous: true,
      body: {
        ...customer, slotId: slot.id, clientRequestId: randomUUID(), deliveryType: 'MAGASIN', shop: 'MIDOUN',
        customerEmail: 'mandat@boura.test', paymentChoice: 'MONEY_TRANSFER', items: [line],
      },
    });
    const link = { orderNumber: prepaid.orderNumber };
    await call('POST', '/orders/number/{orderNumber}/transfer', {
      anonymous: true, params: link,
      body: { token: prepaid.verificationToken, service: 'WESTERN_UNION', reference: '1234567890', senderName: 'Marie' },
    });
    await call('GET', '/orders/number/{orderNumber}/payment', {
      anonymous: true, params: link, headers: { 'x-tracking-token': prepaid.verificationToken },
    });
    const [declared] = await call('GET', '/admin/orders/{orderId}/transfers', { params: { orderId: prepaid.id } });
    await call('POST', '/admin/orders/{orderId}/transfers/{transferId}/reject', {
      params: { orderId: prepaid.id, transferId: declared.id }, body: { reason: 'Référence inconnue' },
    });
    await call('POST', '/orders/number/{orderNumber}/transfer', {
      anonymous: true, params: link,
      body: { token: prepaid.verificationToken, service: 'MONEYGRAM', reference: '87654321', senderName: 'Marie' },
    });
    const pending = (await call('GET', '/admin/orders/{orderId}/transfers', { params: { orderId: prepaid.id } })).at(-1);
    await call('POST', '/admin/orders/{orderId}/transfers/{transferId}/collect', {
      params: { orderId: prepaid.id, transferId: pending.id }, body: { amount: prepaid.finalAmount },
    });

    await call('GET', '/admin/orders');
    await call('GET', '/admin/orders/daily-payments');
    for (const id of [online.id, draft.id, walkIn.id]) {
      await call('GET', '/admin/orders/{id}', { params: { id } });
      await call('GET', '/admin/orders/{id}/messages', { params: { id } });
    }
    await call('GET', '/admin/orders/{orderId}/payments', { params: { orderId: draft.id } });
    await call('GET', '/admin/dashboard/stats');

    // ── Notifications ──
    const inbox = await call('GET', '/admin/notifications/inbox');
    expect([...new Set(inbox.map((item: Json) => item.type))].sort()).toEqual(
      ['DRAFT_ORDER_CONFIRMED', 'LOW_STOCK', 'NEW_ORDER', 'ORDER_CANCELLED', 'PAYMENT_DECLARED'],
    );
    await call('GET', '/admin/notifications');
    await call('GET', '/admin/notifications/count');
    await call('PATCH', '/admin/notifications/{id}/read', { params: { id: inbox[0].id } });
    await call('PATCH', '/admin/notifications/read-all');

    // ── Envois en échec ──
    const [failed] = await app.get(DataSource).query(
      `INSERT INTO jobs (type, payload, status, attempts, last_error, finished_at)
       VALUES ('CONTACT_MESSAGE', '{"emailId": "00000000-0000-0000-0000-000000000000"}', 'FAILED', 6, 'refusé', now())
       RETURNING id`,
    );
    expect(await call('GET', '/admin/jobs/failed')).toHaveLength(1);
    await call('POST', '/admin/jobs/{id}/retry', { params: { id: failed.id } });

    // ── Vues de l'admin ──
    await call('GET', '/admin/bouquets');
    await call('GET', '/admin/bouquets/search', { query: '?q=Dou' });
    await call('GET', '/admin/bouquets/{id}', { params: { id: bouquet.id } });
    await call('GET', '/admin/categories');
    await call('GET', '/admin/categories/{id}', { params: { id: category.id } });
    await call('GET', '/admin/categories/{id}/bouquets', { params: { id: category.id } });
    await call('GET', '/admin/categories/{id}/deactivate-check', { params: { id: category.id } });
    await call('PATCH', '/admin/categories/{id}', { params: { id: emptyCategory.id }, body: { displayOrder: 2 } });
    await call('DELETE', '/admin/categories/{id}', { params: { id: emptyCategory.id } });
    await call('PATCH', '/admin/categories/{id}/activate', { params: { id: emptyCategory.id } });
    await call('GET', '/admin/colors');
    await call('GET', '/admin/colors/{id}', { params: { id: color.id } });
    await call('PATCH', '/admin/colors/{id}', { params: { id: color.id }, body: { name: 'Rouge vif' } });
    await call('GET', '/admin/settings');
    await call('PATCH', '/admin/settings', { body: { newBadgeDays: 15 } });
    await call('GET', '/admin/shop-info');
    await call('GET', '/admin/bouquets/quality');
    await call('PATCH', '/admin/shop-info', { body: { hours: 'Lundi - Samedi : 9h - 18h' } });
    await call('PUT', '/delivery-zones/{id}', { params: { id: zone.id }, body: { description: 'Centre' } });

    // ── Atelier ──
    await call('PATCH', '/admin/orders/{id}/workshop-note', { params: { id: online.id }, body: { note: 'Sans ruban' } });
    await call('GET', '/admin/workshop', { query: `?date=${deliveryDate}` });
    await call('GET', '/admin/workshop/days', { query: `?from=${deliveryDate}` });
    await call('GET', '/admin/workshop/days', { query: '?from=2026-13-45', status: 400 });

    // ── Tournées et caisse des livreurs ──
    const courier = await call('POST', '/admin/users', {
      body: { email: 'livreur@boura.test', password: 'Motdepasse-12!', name: 'Karim', role: 'COURIER' },
    });
    await app.get(DataSource).query(`UPDATE users SET must_change_password = false WHERE id = $1`, [courier.id]);
    const today = shopDay();
    const parcels: Json[] = [];
    for (const email of ['porte@boura.test', 'absent@boura.test']) {
      const parcel = await call('POST', '/admin/orders/draft', {
        body: { ...customer, customerEmail: email, deliveryDate: today, ...delivery, orderSource: 'PHONE' },
      });
      await call('POST', '/admin/orders/{id}/confirm-with-items', {
        params: { id: parcel.id }, body: { items: [line], paymentAmount: 0, paymentStatus: 'PENDING' },
      });
      for (const status of ['PREPARING', 'READY']) {
        await call('PATCH', '/admin/orders/{id}/status', { params: { id: parcel.id }, body: { status } });
      }
      parcels.push(parcel);
    }
    await call('PUT', '/admin/tours', {
      body: { courierId: courier.id, date: today, shop: 'MIDOUN', slotStart: null, orderIds: parcels.map((p) => p.id), previous: [] },
    });
    await call('GET', '/admin/tours', { query: `?date=${today}&shop=MIDOUN` });
    await call('GET', '/admin/tours/days', { query: `?from=${today}&shop=MIDOUN` });
    await call('GET', '/admin/tours/days', { query: '?from=2026-13-45&shop=MIDOUN', status: 400 });
    await call('GET', '/admin/tours/couriers/{id}/load', { params: { id: courier.id } });

    const gerant = cookie;
    cookie = undefined;
    await call('POST', '/auth/login', { body: { email: 'livreur@boura.test', password: 'Motdepasse-12!' } });
    const { stops } = await call('GET', '/courier/tour');
    for (const stop of stops) {
      await call('POST', '/courier/deliveries/{id}/depart', { params: { id: stop.id }, body: { actionId: randomUUID() } });
    }
    await call('POST', '/courier/deliveries/{id}/deliver', {
      params: { id: stops[0].id }, body: { actionId: randomUUID(), deliveredTo: 'Amal', collected: stops[0].amountDue },
    });
    await call('POST', '/courier/deliveries/{id}/fail', {
      params: { id: stops[1].id }, body: { actionId: randomUUID(), reason: 'NOBODY' },
    });
    await call('GET', '/courier/tour');
    cookie = gerant;

    const [held] = await call('GET', '/admin/cash-handovers/pending');
    await call('POST', '/admin/cash-handovers', {
      body: {
        courierId: courier.id, shop: 'MIDOUN', expectedAmount: held.total, countedAmount: held.total - 1,
        note: 'Pièce manquante', requestId: randomUUID(),
      },
    });
    const journal = await call('GET', '/admin/orders/daily-payments');
    expect(journal.handovers).toHaveLength(1);
    await call('GET', '/admin/orders/{orderId}/payments', { params: { orderId: parcels[0].id } });
    expect((await call('GET', '/admin/notifications/inbox')).map((item: Json) => item.type)).toContain('DELIVERY_FAILED');
    const proof = await call('GET', '/orders/number/{orderNumber}', {
      anonymous: true,
      params: { orderNumber: parcels[0].orderNumber },
      headers: { 'x-tracking-token': parcels[0].verificationToken },
    });
    expect(proof.handedOver.to).toBe('Amal');

    // ── Ce que voit le site ──
    const manager = cookie;
    cookie = undefined;
    const slug = bouquet.slug;
    for (const route of ['/bouquets', '/bouquets/facets', '/bouquets/featured', '/categories', '/colors',
      '/delivery-zones', '/settings', '/shop-info', '/slots/week']) {
      await call('GET', route);
    }
    await call('GET', '/bouquets/slug/{slug}', { params: { slug } });
    await call('GET', '/slots', { query: `?from=${deliveryDate}&to=${deliveryDate}&type=LIVRAISON&quantity=1` });
    for (const route of ['/bouquets/{id}', '/bouquets/{id}/availability', '/bouquets/{id}/price', '/delivery-zones/{id}']) {
      await call('GET', route, { params: { id: route.startsWith('/bouquets') ? bouquet.id : zone.id } });
    }
    await call('GET', '/categories/{slug}', { params: { slug: category.slug } });
    await call('GET', '/orders/number/{orderNumber}', {
      params: { orderNumber: online.orderNumber }, headers: { 'x-tracking-token': online.verificationToken },
    });
    await call('POST', '/orders/lookup', {
      anonymous: true, body: { clientRequestId: randomUUID(), email: 'amal@boura.test' },
    });
    const check = await call('POST', '/orders/verify', {
      body: { orderNumber: online.orderNumber, email: 'Amal@Boura.test' },
    });
    expect(Object.keys(check).sort()).toEqual(['deliveryDate', 'orderNumber', 'status']);
    await call('POST', '/email', {
      body: { name: 'Amal', email: 'amal@boura.test', phone: '22123456', subject: 'Question', message: 'Bonjour à toute l’équipe' },
    });
    await call('POST', '/gdpr/export/request', { body: { email: 'amal@boura.test' } });
    const { JwtService } = jest.requireActual<typeof import('@nestjs/jwt')>('@nestjs/jwt');
    const { GdprService } = jest.requireActual<typeof import('../gdpr/gdpr.service')>('../gdpr/gdpr.service');
    const gdpr = app.get<{ tokenSecret: string }>(GdprService);
    const exportToken = await new JwtService().signAsync(
      { sub: 'amal@boura.test', purpose: 'gdpr-export' }, { secret: gdpr.tokenSecret, expiresIn: '5m' },
    );
    const exported = await call('POST', '/gdpr/export', { body: { token: exportToken } });
    expect(exported.totalOrders).toBe(1);
    expect(exported.contactMessages).toEqual([expect.objectContaining({ subject: 'Question' })]);

    // ── Suppressions et fin de session ──
    cookie = manager;
    const taken = await call('GET', '/admin/slots/closures/{date}/orders', { params: { date: deliveryDate } });
    expect(taken.length).toBeGreaterThan(0);
    await call('DELETE', '/admin/bouquets/{id}/compositions/{productId}', {
      params: { id: bouquet.id, productId: scarce.id },
    });
    await call('DELETE', '/admin/bouquets/{id}', { params: { id: bouquet.id } });
    const unused = await call('POST', '/admin/colors', { body: { name: 'Inutilisée', hex: '#000000' } });
    await call('PATCH', '/admin/colors/{id}', { params: { id: unused.id }, body: { isActive: false } });
    await call('PATCH', '/admin/colors/{id}/activate', { params: { id: unused.id } });
    await call('DELETE', '/admin/colors/{id}', { params: { id: unused.id } });
    const orphan = await call('POST', '/admin/products', { body: { name: 'Ruban', price: 1, maxStock: 10 } });
    await call('DELETE', '/admin/products/{id}', { params: { id: orphan.id } });
    await call('DELETE', '/admin/users/{id}', { params: { id: user.id } });
    await call('DELETE', '/delivery-zones/{id}', { params: { id: zone.id } });
    await call('PATCH', '/auth/change-password', {
      body: { currentPassword: 'Motdepasse-1!', newPassword: 'Motdepasse-2!' },
    });
    await call('POST', '/auth/logout', {});

    // Aucune route de lecture ne doit échapper à la comparaison
    const reads = Object.entries(document.paths)
      .filter(([, methods]) => methods.get && responseSchema(methods.get))
      .map(([path]) => `GET ${path.replace(/^\/api/, '')}`);
    expect(reads.filter((read) => !verified.has(read))).toEqual([]);
  }, 60000);
});
