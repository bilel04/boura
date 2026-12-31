import { Test } from '@nestjs/testing';
import type { NestExpressApplication } from '@nestjs/platform-express';
import * as bcrypt from 'bcryptjs';
import { createHash, randomUUID } from 'node:crypto';
import type { AddressInfo } from 'node:net';
import { io, type Socket } from 'socket.io-client';
import { DataSource } from 'typeorm';

/* eslint-disable @typescript-eslint/no-explicit-any, @typescript-eslint/no-unsafe-assignment, @typescript-eslint/no-unsafe-member-access, @typescript-eslint/no-unsafe-argument */

const url = process.env.BOURA_TEST_DATABASE_URL;
const ADMIN_URL = 'http://admin.boura.test';
const SHOP_URL = 'http://boura.test';
const PASSWORD = 'Motdepasse-1!';

(url ? describe : describe.skip)('Sessions : cookie, origine et fermetures', () => {
  const database = `boura_sessions_${randomUUID().replaceAll('-', '')}`;
  const environment = { ...process.env };
  let admin: DataSource;
  let app: NestExpressApplication;
  let db: DataSource;
  let base: string;
  const sockets: Socket[] = [];

  interface Call { cookie?: string; origin?: string | null; body?: unknown; form?: FormData }

  async function call(method: string, path: string, { cookie, origin = ADMIN_URL, body, form }: Call = {}) {
    const response = await fetch(`${base}/api${path}`, {
      method,
      headers: {
        ...(origin && { origin }),
        ...(cookie && { cookie }),
        ...(body !== undefined && { 'content-type': 'application/json' }),
      },
      body: form ?? (body === undefined ? undefined : JSON.stringify(body)),
    });
    const text = await response.text();
    return {
      status: response.status,
      body: text ? JSON.parse(text) : undefined,
      text,
      setCookie: response.headers.get('set-cookie') ?? '',
      headers: response.headers,
    };
  }

  /** Crée un compte et ouvre une session ; rend le cookie à renvoyer. */
  async function account(role: 'ADMIN' | 'FLEURISTE' = 'ADMIN') {
    const email = `${randomUUID()}@boura.test`;
    const [{ id }] = await db.query(
      `INSERT INTO users (email, password_hash, name, role) VALUES ($1, $2, 'Compte', $3) RETURNING id`,
      [email, await bcrypt.hash(PASSWORD, 4), role],
    );
    const login = () => call('POST', '/auth/login', { body: { email, password: PASSWORD } });
    const open = async () => (await login()).setCookie.split(';')[0];
    return { id: id as string, email, login, open };
  }

  /** Résout à `true` si le serveur garde la connexion, à `false` s'il la coupe. */
  function connect(cookie: string, origin = ADMIN_URL) {
    const socket = io(`${base}/api/notifications`, {
      transports: ['websocket'], reconnection: false, extraHeaders: { cookie, origin },
    });
    sockets.push(socket);
    const closed = new Promise<string>((resolve) => {
      socket.on('disconnect', resolve);
      socket.on('connect_error', (error) => resolve(error.message));
    });
    const kept = Promise.race([
      closed.then(() => false),
      new Promise<boolean>((resolve) => setTimeout(() => resolve(true), 300)),
    ]);
    return { socket, closed, kept };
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
      JWT_SECRET: 'sessions-secret-de-test',
      FRONTEND_CLIENT_URL: SHOP_URL,
      FRONTEND_ADMIN_URL: ADMIN_URL,
      SUPABASE_URL: 'http://127.0.0.1:9',
      SUPABASE_SERVICE_ROLE_KEY: 'sessions',
      RESEND_API_KEY: 're_sessions',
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

  afterEach(() => sockets.splice(0).forEach((socket) => socket.disconnect()));

  afterAll(async () => {
    await app?.close();
    if (admin?.isInitialized) {
      await admin.query(`DROP DATABASE IF EXISTS ${database} WITH (FORCE)`);
      await admin.destroy();
    }
    process.env = environment;
  });

  it('pose un cookie illisible par la page et ne garde en base que son empreinte', async () => {
    const user = await account();
    const login = await user.login();
    expect(login.setCookie).toMatch(/^boura_session=[\w-]{43}; Max-Age=2592000; Path=\/; .*HttpOnly; SameSite=Strict$/);

    const [cookie] = login.setCookie.split(';');
    const token = cookie.split('=')[1];
    const [{ token_hash }] = await db.query('SELECT token_hash FROM sessions WHERE user_id = $1', [user.id]);
    expect(token_hash).toBe(createHash('sha256').update(token).digest('hex'));
    expect((await call('GET', '/auth/me', { cookie })).body.id).toBe(user.id);
    // Une lecture ouverte hors d'un script n'annonce pas d'origine
    expect((await call('GET', '/auth/me', { cookie, origin: null })).status).toBe(200);
  });

  it('refuse le cookie à toute autre adresse que l’admin, lectures et photos comprises', async () => {
    const cookie = await (await account()).open();
    const photo = () => {
      const form = new FormData();
      form.append('bucket', 'bouquets');
      form.append('file', new Blob([new Uint8Array([137, 80, 78, 71])], { type: 'image/png' }), 'a.png');
      return form;
    };
    for (const origin of [SHOP_URL, 'https://ailleurs.test', 'null']) {
      expect((await call('GET', '/admin/orders', { cookie, origin })).status).toBe(403);
      expect((await call('POST', '/admin/colors', { cookie, origin, body: { name: 'X', hex: '#000000' } })).status).toBe(403);
      expect((await call('POST', '/media/upload', { cookie, origin, form: photo() })).status).toBe(403);
    }
    expect((await call('POST', '/admin/colors', { cookie, origin: null, body: {} })).status).toBe(403);
    expect((await db.query('SELECT count(*)::int AS n FROM colors'))[0].n).toBe(0);
  });

  it('n’ouvre pas de session à la demande d’un autre site', async () => {
    const user = await account();
    const login = await call('POST', '/auth/login', {
      origin: SHOP_URL, body: { email: user.email, password: PASSWORD },
    });
    expect([login.status, login.setCookie]).toEqual([403, '']);
  });

  it('refuse un cookie rejoué après déconnexion, sans toucher aux autres sessions', async () => {
    const user = await account();
    const [cookie, other] = [await user.open(), await user.open()];
    const logout = await call('POST', '/auth/logout', { cookie, body: {} });

    expect(logout.setCookie).toMatch(/^boura_session=;/);
    expect((await call('GET', '/auth/me', { cookie })).status).toBe(401);
    expect((await call('GET', '/auth/me', { cookie: other })).status).toBe(200);
  });

  /** Attend qu'une requête soit arrêtée par un verrou de la base. */
  async function blocked() {
    for (let attempt = 0; attempt < 100; attempt++) {
      const [{ n }] = await db.query(
        `SELECT count(*)::int AS n FROM pg_stat_activity WHERE datname = current_database() AND wait_event_type = 'Lock'`,
      );
      if (n) return;
      await new Promise((resolve) => setTimeout(resolve, 20));
    }
    throw new Error('Aucune requête en attente');
  }

  it('n’ouvre pas de session avec un mot de passe changé pendant la connexion', async () => {
    const user = await account();
    const change = db.createQueryRunner();
    await change.startTransaction();
    try {
      // Pas encore validé : la connexion lit et accepte l'ancien mot de passe
      await change.query('UPDATE users SET password_hash = $1 WHERE id = $2', [await bcrypt.hash('Autre-1!', 4), user.id]);
      const login = user.login();
      await blocked();
      await change.commitTransaction();

      const response = await login;
      expect([response.status, response.setCookie]).toEqual([401, '']);
      expect((await db.query('SELECT count(*)::int AS n FROM sessions WHERE user_id = $1', [user.id]))[0].n).toBe(0);
    } finally {
      if (change.isTransactionActive) await change.rollbackTransaction();
      await change.release();
    }
  });

  it.each([
    ['un changement de mot de passe', (own: string, _manager: string, _id: string) =>
      call('PATCH', '/auth/change-password', { cookie: own, body: { currentPassword: PASSWORD, newPassword: 'Motdepasse-2!' } })],
    ['une réinitialisation par un administrateur', (_own: string, manager: string, id: string) =>
      call('PATCH', `/admin/users/${id}`, { cookie: manager, body: { password: 'Motdepasse-12!', currentPassword: PASSWORD } })],
    ['une désactivation', (_own: string, manager: string, id: string) =>
      call('DELETE', `/admin/users/${id}`, { cookie: manager })],
  ])('n’enregistre pas %s si les sessions ne peuvent pas être fermées', async (_, change) => {
    const manager = await (await account()).open();
    const user = await account();
    const cookie = await user.open();
    const row = async () =>
      (await db.query('SELECT password_hash, is_active FROM users WHERE id = $1', [user.id]))[0];
    const before = await row();

    await db.query(`CREATE FUNCTION panne() RETURNS trigger LANGUAGE plpgsql AS $$ BEGIN RAISE 'panne'; END $$`);
    await db.query('CREATE TRIGGER panne BEFORE DELETE ON sessions FOR EACH ROW EXECUTE FUNCTION panne()');
    try {
      expect((await change(cookie, manager, user.id)).status).toBe(500);
    } finally {
      await db.query('DROP FUNCTION panne() CASCADE');
    }
    expect(await row()).toEqual(before);
  });

  it('ferme les autres sessions au changement de mot de passe et renouvelle la sienne', async () => {
    const user = await account();
    const [cookie, other] = [await user.open(), await user.open()];
    const changed = await call('PATCH', '/auth/change-password', {
      cookie, body: { currentPassword: PASSWORD, newPassword: 'Motdepasse-2!' },
    });
    const renewed = changed.setCookie.split(';')[0];

    expect(renewed).not.toBe(cookie);
    // L'ancienne API lit encore ce compteur : un retour arrière garde ses jetons coupés
    expect((await db.query('SELECT token_version FROM users WHERE id = $1', [user.id]))[0].token_version).toBe(1);
    expect((await call('GET', '/auth/me', { cookie: renewed })).status).toBe(200);
    expect((await call('GET', '/auth/me', { cookie })).status).toBe(401);
    expect((await call('GET', '/auth/me', { cookie: other })).status).toBe(401);
  });

  it.each([
    ['désactivé', { isActive: false }],
    ['rétrogradé', { role: 'FLEURISTE' }],
    ['renommé', { email: 'nouvelle-adresse@boura.test' }],
    ['dont le mot de passe est réinitialisé', { password: 'Motdepasse-12!', currentPassword: PASSWORD }],
  ])('coupe la requête suivante et le temps réel d’un compte %s', async (_, change) => {
    const manager = await (await account()).open();
    const user = await account();
    const cookie = await user.open();
    const live = connect(cookie);
    expect(await live.kept).toBe(true);

    expect((await call('PATCH', `/admin/users/${user.id}`, { cookie: manager, body: change })).status).toBe(200);
    expect(await live.closed).toBe('io server disconnect');
    expect((await call('GET', '/auth/me', { cookie })).status).toBe(401);
  });

  it('coupe le temps réel de la session déconnectée seulement', async () => {
    const user = await account();
    const [cookie, other] = [await user.open(), await user.open()];
    const [live, stays] = [connect(cookie), connect(other)];
    expect([await live.kept, await stays.kept]).toEqual([true, true]);

    await call('POST', '/auth/logout', { cookie, body: {} });
    expect(await live.closed).toBe('io server disconnect');
    expect(stays.socket.connected).toBe(true);
  });

  it('n’accepte le temps réel que depuis l’admin, et l’ouvre à la fleuriste', async () => {
    const cookie = await (await account()).open();
    expect(await connect(cookie, SHOP_URL).kept).toBe(false);
    expect(await connect(await (await account('FLEURISTE')).open()).kept).toBe(true);
    expect(await connect('boura_session=inconnu').kept).toBe(false);
  });

  it('ouvre à une fleuriste l’atelier seul, jusqu’au dernier jour de son accès', async () => {
    const florist = await account('FLEURISTE');
    const cookie = await florist.open();
    expect((await call('GET', '/admin/workshop', { cookie })).status).toBe(200);
    expect((await call('GET', '/admin/orders', { cookie })).status).toBe(403);
    expect((await call('GET', '/admin/notifications', { cookie })).status).toBe(403);

    await db.query(`UPDATE users SET access_ends_on = (now() AT TIME ZONE 'Africa/Tunis')::date WHERE id = $1`, [florist.id]);
    expect((await call('GET', '/admin/workshop', { cookie })).status).toBe(200);
    await db.query(`UPDATE users SET access_ends_on = access_ends_on - 1 WHERE id = $1`, [florist.id]);
    // La session ouverte hier ne sert plus, et aucune nouvelle ne s'ouvre
    expect((await call('GET', '/admin/workshop', { cookie })).status).toBe(401);
    expect((await florist.login()).status).toBe(401);
  });

  it('éteint une session inactive depuis 24 h, ou vieille de 30 jours', async () => {
    const user = await account();
    const idle = await user.open();
    await db.query(`UPDATE sessions SET last_seen_at = now() - interval '23 hours' WHERE user_id = $1`, [user.id]);
    expect((await call('GET', '/auth/me', { cookie: idle })).status).toBe(200);
    // Cette requête a été notée : le délai repart
    const [{ seen }] = await db.query(
      `SELECT last_seen_at > now() - interval '1 minute' AS seen FROM sessions WHERE user_id = $1`, [user.id],
    );
    expect(seen).toBe(true);

    await db.query(`UPDATE sessions SET last_seen_at = now() - interval '25 hours' WHERE user_id = $1`, [user.id]);
    expect((await call('GET', '/auth/me', { cookie: idle })).status).toBe(401);

    const old = await user.open();
    await db.query(`UPDATE sessions SET expires_at = now() - interval '1 second' WHERE user_id = $1`, [user.id]);
    expect((await call('GET', '/auth/me', { cookie: old })).status).toBe(401);
    // La connexion suivante fait le ménage
    await user.open();
    expect((await db.query('SELECT count(*)::int AS n FROM sessions WHERE user_id = $1', [user.id]))[0].n).toBe(1);
  });
});
