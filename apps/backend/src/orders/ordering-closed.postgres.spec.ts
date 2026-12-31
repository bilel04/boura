import { Test } from '@nestjs/testing';
import type { NestExpressApplication } from '@nestjs/platform-express';
import { randomUUID } from 'node:crypto';
import type { AddressInfo } from 'node:net';
import { DataSource } from 'typeorm';


const url = process.env.BOURA_TEST_DATABASE_URL;
const ADMIN_URL = 'http://admin.boura.test';

(url ? describe : describe.skip)('Commande en ligne fermée : refus explicite et sans effet', () => {
  const database = `boura_closed_${randomUUID().replaceAll('-', '')}`;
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
      ORDERING_ENABLED: 'false',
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

  }, 60000);

  afterAll(async () => {
    await app?.close();
    if (admin?.isInitialized) {
      await admin.query(`DROP DATABASE IF EXISTS ${database} WITH (FORCE)`);
      await admin.destroy();
    }
    process.env = environment;
  });

  it('répond 503 avec le message métier, sans rien écrire', async () => {
    const count = async () => {
      const rows: { orders: string; movements: string; jobs: string }[] = await db.query(
        `SELECT (SELECT COUNT(*) FROM orders) AS orders,
                (SELECT COUNT(*) FROM stock_movements) AS movements,
                (SELECT COUNT(*) FROM jobs) AS jobs`,
      );
      return rows[0];
    };
    const before = await count();

    const response = await fetch(`${base}/api/orders`, {
      method: 'POST',
      headers: { origin: 'http://boura.test', 'content-type': 'application/json' },
      body: JSON.stringify({
        requestId: randomUUID(),
        customerName: 'Client Test',
        customerPhone: '+21620000000',
        items: [{ bouquetId: randomUUID(), quantity: 1 }],
      }),
    });

    expect(response.status).toBe(503);
    expect(await response.json()).toMatchObject({
      statusCode: 503,
      message: ["La commande en ligne n'est pas encore ouverte."],
      error: 'Service Unavailable',
      code: 'ORDERING_DISABLED',
    });
    expect(await count()).toEqual(before);
  });
});
