import { Test } from '@nestjs/testing';
import type { NestExpressApplication } from '@nestjs/platform-express';
import { randomUUID } from 'node:crypto';
import type { AddressInfo } from 'node:net';
import { DataSource } from 'typeorm';


const url = process.env.BOURA_TEST_DATABASE_URL;
const ADMIN_URL = 'http://admin.boura.test';

(url ? describe : describe.skip)('Tranches de budget : un prix inconnu n’en fait partie d’aucune', () => {
  const database = `boura_budget_${randomUUID().replaceAll('-', '')}`;
  const environment = { ...process.env };
  let admin: DataSource;
  let app: NestExpressApplication;
  let db: DataSource;
  let base: string;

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
      JWT_SECRET: 'quality-secret-de-test',
      FRONTEND_CLIENT_URL: 'http://boura.test',
      FRONTEND_ADMIN_URL: ADMIN_URL,
      SUPABASE_URL: 'http://127.0.0.1:9',
      SUPABASE_SERVICE_ROLE_KEY: 'quality',
      RESEND_API_KEY: 're_quality',
    };
    // Chargés après la configuration : la connexion est lue à l'importation
    const { AppModule } = jest.requireActual<typeof import('../app.module')>('../app.module');
    const { setupApp } = jest.requireActual<typeof import('../app.setup')>('../app.setup');
    const module = await Test.createTestingModule({ imports: [AppModule] }).compile();
    app = module.createNestApplication<NestExpressApplication>({ logger: false });
    setupApp(app, [ADMIN_URL]);
    await app.listen(0, '127.0.0.1');
    base = `http://127.0.0.1:${(app.getHttpServer().address() as AddressInfo).port}`;
    db = app.get(DataSource);
    await db.synchronize();

    const [{ id: category }]: { id: string }[] = await db.query(`INSERT INTO categories (name, slug) VALUES ('Mariage', 'mariage') RETURNING id`);
    const [{ id: color }]: { id: string }[] = await db.query(`INSERT INTO colors (name, slug, hex) VALUES ('Rouge', 'rouge', '#cc0000') RETURNING id`);
    const bouquets: [string, number | null, number | null][] = [
      ['sans-prix', null, null],
      ['prix-zero', 0, null],
      ['quarante', 40, null],
      ['soixante', 60, null],
      ['cent-vingt', 120, null],
      ['promo', 55, 80],
    ];
    for (const [name, price, compareAt] of bouquets) {
      const [{ id }]: { id: string }[] = await db.query(
        `INSERT INTO bouquets (name, slug, description, category_id, price, compare_at_price, status)
         VALUES ($1, $1, 'Bouquet de test', $2, $3, $4, 'available') RETURNING id`,
        [name, category, price, compareAt],
      );
      await db.query('INSERT INTO bouquet_colors (bouquet_id, color_id) VALUES ($1, $2)', [id, color]);
    }
  }, 60000);

  afterAll(async () => {
    await app?.close();
    if (admin?.isInitialized) {
      await admin.query(`DROP DATABASE IF EXISTS ${database} WITH (FORCE)`);
      await admin.destroy();
    }
    process.env = environment;
  });

  async function get<T>(path: string) {
    const response = await fetch(`${base}/api${path}`);
    expect(response.status).toBe(200);
    return (await response.json()) as T;
  }
  const slugs = async (query: string) =>
    (await get<{ data: { slug: string }[] }>(`/bouquets?${query}`)).data.map((b) => b.slug).sort();
  const counts = async (query: string) =>
    (await get<{ priceRanges: { range: string; count: number }[] }>(`/bouquets/facets?${query}`))
      .priceRanges.map((band) => band.count);

  it.each(['', 'category=mariage', 'category=mariage&color=rouge'])(
    'exclut le prix inconnu et le prix 0 de « Moins de 60 DT » (%s)',
    async (filters) => {
      expect(await slugs(`${filters}&priceRanges=0-59.99`)).toEqual(['promo', 'quarante']);
      expect(await counts(filters)).toEqual([2, 1, 1]);
    },
  );

  it('les exclut aussi des bornes minimale et maximale', async () => {
    expect(await slugs('maxPrice=50')).toEqual(['quarante']);
    expect(await slugs('minPrice=0&maxPrice=59')).toEqual(['promo', 'quarante']);
  });

  const sorted = async (query: string) =>
    (await get<{ data: { slug: string }[] }>(`/bouquets?${query}`)).data.map((b) => b.slug);

  // « promo » vaut 55, son ancien prix barré de 80 ne compte pas
  it.each([
    ['price_asc', ['quarante', 'promo', 'soixante', 'cent-vingt']],
    ['price_desc', ['cent-vingt', 'soixante', 'promo', 'quarante']],
  ])('place les prix sur demande à la fin (%s), page après page', async (sortBy, known) => {
    for (const filters of ['', 'category=mariage&color=rouge']) {
      const all = await sorted(`${filters}&sortBy=${sortBy}`);
      expect(all.slice(0, 4)).toEqual(known);
      expect(all.slice(4).sort()).toEqual(['prix-zero', 'sans-prix']);

      const pages = [];
      for (const page of [1, 2, 3]) pages.push(...(await sorted(`${filters}&sortBy=${sortBy}&limit=2&page=${page}`)));
      expect(pages).toEqual(all);
    }
    expect(await sorted(`sortBy=${sortBy}&priceRanges=0-59.99`)).toEqual(
      sortBy === 'price_asc' ? ['quarante', 'promo'] : ['promo', 'quarante'],
    );
  });

  it('les garde sans filtre de budget, catalogue et occasion', async () => {
    const all = ['cent-vingt', 'prix-zero', 'promo', 'quarante', 'sans-prix', 'soixante'];
    expect(await slugs('')).toEqual(all);
    expect(await slugs('category=mariage')).toEqual(all);
  });
});
