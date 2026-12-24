/* eslint-disable @typescript-eslint/no-unsafe-member-access */
import { randomUUID } from 'node:crypto';
import { join } from 'node:path';
import { DataSource } from 'typeorm';
import { TransfersService } from '../payments/transfers.service';
import { Order, OrderSource } from './entities/order.entity';
import { OrderQueriesService } from './order-queries.service';
import { rewriteTokens, TrackingTokenService } from './tracking-token.service';

const url = process.env.BOURA_TEST_DATABASE_URL;
const postgres = url ? describe : describe.skip;

postgres('Jeton de suivi chiffré sur PostgreSQL', () => {
  const schema = 'test_tokens_' + randomUUID().replace(/-/g, '');
  const previous = process.env.TRACKING_TOKEN_KEY;
  let db: DataSource;
  let queries: OrderQueriesService;
  let legacy: Order;
  let legacyToken: string;

  const use = (value: string) => (process.env.TRACKING_TOKEN_KEY = value);
  const KEY = '0f'.repeat(32);
  const column = async (id: string) =>
    (await db.query('SELECT verification_token AS token, updated_at FROM orders WHERE id = $1', [id]))[0] as
      { token: string; updated_at: Date };
  const order = () =>
    db.getRepository(Order).save(db.getRepository(Order).create({
      customerName: 'Amal', customerPhone: '+21620000000', customerEmail: 'amal@boura.test',
      totalAmount: 10, finalAmount: 10, orderSource: OrderSource.PHONE, deliveryDate: '2030-01-05', deliveryZone: 'Midoun', deliveryPrice: 0,
    }));
  const tracked = (number: string, token: string) => queries.findByOrderNumberWithToken(number, token);

  beforeAll(async () => {
    use('');
    db = new DataSource({
      type: 'postgres', url, schema,
      extra: { options: `-c search_path=${schema},public` },
      entities: [join(__dirname, '../**/*.entity.ts')],
    });
    await db.initialize();
    await db.query(`CREATE SCHEMA "${schema}"`);
    await db.synchronize();
    queries = new OrderQueriesService(db.getRepository(Order));
    legacy = await order();
    legacyToken = legacy.verificationToken;
  }, 30000);

  afterAll(async () => {
    use(previous ?? '');
    if (db?.isInitialized) {
      try { await db.query(`DROP SCHEMA "${schema}" CASCADE`); }
      finally { await db.destroy(); }
    }
  });

  it('chiffre les nouvelles commandes et retrouve les anciennes comme les nouvelles', async () => {
    use(KEY);
    const created = await order();
    expect((await column(created.id)).token).toMatch(/^enc1:/);
    for (const [number, token] of [[created.orderNumber, created.verificationToken], [legacy.orderNumber, legacyToken]]) {
      expect((await tracked(number, token))?.verificationToken).toBe(token);
      expect(await tracked(number, 'faux')).toBeNull();
    }
    // Le lien de paiement passe par la même comparaison
    const transfers = new TransfersService(db, {} as never, {} as never, {} as never, {} as never);
    await expect(transfers.paymentInfo(created.orderNumber, 'faux')).rejects.toThrow('Commande introuvable');
  });

  it('chiffre au démarrage les jetons restés en clair, sans casser les liens', async () => {
    use(KEY);
    await new TrackingTokenService(db).onApplicationBootstrap();
    expect((await column(legacy.id)).token).toMatch(/^enc1:/);
    expect((await tracked(legacy.orderNumber, legacyToken))?.orderNumber).toBe(legacy.orderNumber);
  });

  it('ne réécrit pas le jeton quand la commande est enregistrée sans changement', async () => {
    use(KEY);
    const before = await column(legacy.id);
    const loaded = await db.getRepository(Order).findOneByOrFail({ id: legacy.id });
    await db.getRepository(Order).save(loaded);
    expect(await column(legacy.id)).toEqual(before);
  });

  it('refuse de démarrer sans la bonne clé', async () => {
    for (const wrong of ['', '1e'.repeat(32)]) {
      use(wrong);
      await expect(new TrackingTokenService(db).onApplicationBootstrap()).rejects.toThrow();
    }
  });

  it('rend les jetons en clair pour un retour arrière', async () => {
    use(KEY);
    expect(await rewriteTokens(db, 'open')).toBe(2);
    expect((await column(legacy.id)).token).toBe(legacyToken);
  });
});
