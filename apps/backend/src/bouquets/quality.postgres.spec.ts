import { Test } from '@nestjs/testing';
import type { NestExpressApplication } from '@nestjs/platform-express';
import * as bcrypt from 'bcryptjs';
import { randomUUID } from 'node:crypto';
import type { AddressInfo } from 'node:net';
import { DataSource } from 'typeorm';

/* eslint-disable @typescript-eslint/no-unsafe-assignment, @typescript-eslint/no-unsafe-member-access */

const url = process.env.BOURA_TEST_DATABASE_URL;
const ADMIN_URL = 'http://admin.boura.test';
const PASSWORD = 'Motdepasse-1!';

(url ? describe : describe.skip)('Qualité du catalogue : compteurs et liste filtrée', () => {
  const database = `boura_quality_${randomUUID().replaceAll('-', '')}`;
  const environment = { ...process.env };
  let admin: DataSource;
  let app: NestExpressApplication;
  let db: DataSource;
  let base: string;
  let cookie: string;

  async function get(path: string) {
    const response = await fetch(`${base}/api${path}`, { headers: { origin: ADMIN_URL, cookie } });
    return { status: response.status, body: await response.json() };
  }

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

    const email = `${randomUUID()}@boura.test`;
    await db.query(`INSERT INTO users (email, password_hash, name, role) VALUES ($1, $2, 'Admin', 'ADMIN')`, [email, await bcrypt.hash(PASSWORD, 4)]);
    const login = await fetch(`${base}/api/auth/login`, {
      method: 'POST', headers: { origin: ADMIN_URL, 'content-type': 'application/json' },
      body: JSON.stringify({ email, password: PASSWORD }),
    });
    cookie = (login.headers.get('set-cookie') ?? '').split(';')[0];

    const [{ id: category }] = await db.query(`INSERT INTO categories (name, slug) VALUES ('Mariage', 'mariage') RETURNING id`);
    const [{ id: product }] = await db.query(`INSERT INTO products (name, description, price) VALUES ('Rose', 'Rose rouge', 3) RETURNING id`);
    const long = 'd'.repeat(40);
    const photo = JSON.stringify({ main: 'https://images.test/a.webp' });
    const add = async (name: string, over: { description?: string; images?: string | null; price?: number | null; status?: string; composed?: boolean } = {}) => {
      const { description = long, images = photo, price = 45, status = 'available', composed = false } = over;
      const [{ id }] = await db.query(
        `INSERT INTO bouquets (name, slug, description, category_id, price, status, images) VALUES ($1, $1, $2, $3, $4, $5, $6) RETURNING id`,
        [name, description, category, price, status, images],
      );
      if (composed) await db.query('INSERT INTO bouquet_compositions (bouquet_id, product_id, quantity) VALUES ($1, $2, 5)', [id, product]);
    };
    await add('complet');
    await add('sans-images', { images: null });
    await add('photo-vide', { images: JSON.stringify({ main: '  ' }) });
    await add('court', { description: `  ${'d'.repeat(39)}\n ` });
    await add('rupture', { status: 'out_of_stock' });
    await add('sans-prix', { price: null });
    await add('gratuit', { price: 0 });
    await add('compose', { price: null, composed: true });
    await add('retire', { images: null, description: 'x', price: null, status: 'retired' });
  }, 60000);

  afterAll(async () => {
    await app?.close();
    if (admin?.isInitialized) {
      await admin.query(`DROP DATABASE IF EXISTS ${database} WITH (FORCE)`);
      await admin.destroy();
    }
    process.env = environment;
  });

  const expected = {
    photo: ['photo-vide', 'sans-images'],
    description: ['court'],
    outOfStock: ['rupture'],
    onRequest: ['gratuit', 'sans-prix'],
  };

  it('compte chaque sujet, sans les bouquets retirés', async () => {
    expect((await get('/admin/bouquets/quality')).body).toEqual({ photo: 2, description: 1, outOfStock: 1, onRequest: 2 });
  });

  it.each(Object.entries(expected))('liste pour « %s » les mêmes bouquets que le compteur', async (check, names) => {
    const { body } = await get(`/admin/bouquets?check=${check}&limit=1&sortBy=name&order=ASC`);
    expect(body.total).toBe(names.length);
    const all = (await get(`/admin/bouquets?check=${check}&sortBy=price`)).body.data;
    expect((all as { name: string }[]).map((bouquet) => bouquet.name).sort()).toEqual(names);
  });

  it('ajoute le statut au filtre : un retiré ne sort jamais', async () => {
    expect((await get('/admin/bouquets?check=photo&status=retired')).body.total).toBe(0);
  });

  it('refuse un sujet inconnu', async () => {
    expect((await get('/admin/bouquets?check=prix')).status).toBe(400);
  });

  it('liste les bouquets d’un produit ou d’une couleur, retirés compris, sans les tronquer', async () => {
    const [{ id: tulip }] = await db.query(`INSERT INTO products (name, description, price) VALUES ('Tulipe', 'Tulipe', 2) RETURNING id`);
    const [{ id: color }] = await db.query(`INSERT INTO colors (name, slug, hex) VALUES ('Rose poudré', 'rose-poudre', '#E8B4BC') RETURNING id`);
    const [{ id: other }] = await db.query(`INSERT INTO colors (name, slug, hex) VALUES ('Blanc', 'blanc', '#FFFFFF') RETURNING id`);
    const [{ id: rose }] = await db.query(`SELECT id FROM products WHERE name = 'Rose'`);
    const bouquets: { id: string; name: string }[] = await db.query(`SELECT id, name FROM bouquets WHERE name IN ('complet', 'retire')`);
    for (const { id } of bouquets) {
      await db.query('INSERT INTO bouquet_compositions (bouquet_id, product_id, quantity) VALUES ($1, $2, 1), ($1, $3, 2)', [id, tulip, rose]);
      await db.query('INSERT INTO bouquet_colors (bouquet_id, color_id) VALUES ($1, $2), ($1, $3)', [id, color, other]);
    }

    for (const filter of [`productId=${tulip}`, `colorId=${color}`]) {
      const { body } = await get(`/admin/bouquets?${filter}&sortBy=name&order=ASC&limit=1`);
      expect(body.total).toBe(2);
      expect(body.data[0].name).toBe('complet');
      // Le filtre ne retire ni les autres produits ni les autres couleurs de la fiche
      expect(body.data[0].compositions).toHaveLength(2);
      expect(body.data[0].colors).toHaveLength(2);
    }
    expect((await get(`/admin/bouquets?productId=${randomUUID()}`)).body.total).toBe(0);
    expect((await get('/admin/bouquets?productId=rose')).status).toBe(400);
    expect((await get('/admin/bouquets?colorId=1')).status).toBe(400);
  });
});
