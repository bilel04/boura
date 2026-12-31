import { Test } from '@nestjs/testing';
import type { NestExpressApplication } from '@nestjs/platform-express';
import * as bcrypt from 'bcryptjs';
import { randomUUID } from 'node:crypto';
import type { AddressInfo } from 'node:net';
import { DataSource } from 'typeorm';

/* eslint-disable @typescript-eslint/no-explicit-any, @typescript-eslint/no-unsafe-assignment, @typescript-eslint/no-unsafe-member-access */

const url = process.env.BOURA_TEST_DATABASE_URL;
const ADMIN_URL = 'http://admin.boura.test';
const SHOP_URL = 'http://boura.test';
const PASSWORD = 'Motdepasse-1!';
const NEW_PASSWORD = 'Autre-Motdepasse-2!';

(url ? describe : describe.skip)('Comptes et créneaux : garde-fous', () => {
  const database = `boura_accounts_${randomUUID().replaceAll('-', '')}`;
  const environment = { ...process.env };
  let admin: DataSource;
  let app: NestExpressApplication;
  let db: DataSource;
  let base: string;

  async function call(method: string, path: string, cookie: string, body?: unknown) {
    const response = await fetch(`${base}/api${path}`, {
      method,
      headers: { origin: ADMIN_URL, cookie, ...(body !== undefined && { 'content-type': 'application/json' }) },
      body: body === undefined ? undefined : JSON.stringify(body),
    });
    const text = await response.text();
    return { status: response.status, body: text ? JSON.parse(text) : undefined };
  }

  async function account(role: 'ADMIN' | 'FLEURISTE' = 'ADMIN') {
    const email = `${randomUUID()}@boura.test`;
    const [{ id }] = await db.query(
      `INSERT INTO users (email, password_hash, name, role) VALUES ($1, $2, 'Compte', $3) RETURNING id`,
      [email, await bcrypt.hash(PASSWORD, 4), role],
    );
    const response = await fetch(`${base}/api/auth/login`, {
      method: 'POST',
      headers: { origin: ADMIN_URL, 'content-type': 'application/json' },
      body: JSON.stringify({ email, password: PASSWORD }),
    });
    return { id: id as string, cookie: (response.headers.get('set-cookie') ?? '').split(';')[0] };
  }

  const activeAdmins = async () =>
    Number((await db.query(`SELECT count(*) FROM users WHERE role = 'ADMIN' AND is_active`))[0].count);

  const sendNewMember = jest.fn();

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
      JWT_SECRET: 'accounts-secret-de-test',
      FRONTEND_CLIENT_URL: SHOP_URL,
      FRONTEND_ADMIN_URL: ADMIN_URL,
      SUPABASE_URL: 'http://127.0.0.1:9',
      SUPABASE_SERVICE_ROLE_KEY: 'accounts',
      RESEND_API_KEY: 're_accounts',
    };
    // Chargés après la configuration : la connexion est lue à l'importation
    const { AppModule } = jest.requireActual<typeof import('../app.module')>('../app.module');
    const { setupApp } = jest.requireActual<typeof import('../app.setup')>('../app.setup');
    const { EmailService } = jest.requireActual<typeof import('../email/email.service')>('../email/email.service');
    const module = await Test.createTestingModule({ imports: [AppModule] })
      .overrideProvider(EmailService).useValue({ sendNewMember })
      .compile();

    app = module.createNestApplication<NestExpressApplication>({ logger: false });
    setupApp(app, [ADMIN_URL, SHOP_URL]);
    await app.listen(0, '127.0.0.1');
    base = `http://127.0.0.1:${(app.getHttpServer().address() as AddressInfo).port}`;
    db = app.get(DataSource);
    await db.synchronize();
  }, 60000);

  beforeEach(async () => {
    sendNewMember.mockReset().mockResolvedValue(undefined);
    await db.query('DELETE FROM users');
  });

  afterAll(async () => {
    await app?.close();
    if (admin?.isInitialized) {
      await admin.query(`DROP DATABASE IF EXISTS ${database} WITH (FORCE)`);
      await admin.destroy();
    }
    process.env = environment;
  });

  it('refuse de se désactiver ou de changer son propre rôle', async () => {
    const me = await account();
    await account();

    expect((await call('DELETE', `/admin/users/${me.id}`, me.cookie)).status).toBe(403);
    expect((await call('PATCH', `/admin/users/${me.id}`, me.cookie, { isActive: false })).status).toBe(403);
    expect((await call('PATCH', `/admin/users/${me.id}`, me.cookie, { role: 'FLEURISTE' })).status).toBe(403);
    // Renvoyer son rôle actuel avec un nouveau nom n'est pas en changer
    expect((await call('PATCH', `/admin/users/${me.id}`, me.cookie, { role: 'ADMIN', name: 'Moi' })).status).toBe(200);
    expect(await activeAdmins()).toBe(2);
  });

  it.each([
    ['désactivation', (id: string, cookie: string) => call('DELETE', `/admin/users/${id}`, cookie)],
    ['changement de rôle', (id: string, cookie: string) => call('PATCH', `/admin/users/${id}`, cookie, { role: 'FLEURISTE' })],
  ])('garde un admin quand deux se retirent au même instant (%s)', async (_, withdraw) => {
    for (let round = 0; round < 5; round++) {
      await db.query('DELETE FROM users');
      const first = await account();
      const second = await account();

      const results = await Promise.all([withdraw(second.id, first.cookie), withdraw(first.id, second.cookie)]);

      expect(await activeAdmins()).toBe(1);
      expect(results.filter(({ status }) => status === 200)).toHaveLength(1);
    }
  });

  it('ne se laisse pas contourner par un identifiant écrit en majuscules', async () => {
    const me = await account();
    const upper = me.id.toUpperCase();

    expect((await call('DELETE', `/admin/users/${upper}`, me.cookie)).status).toBe(403);
    expect((await call('PATCH', `/admin/users/${upper}`, me.cookie, { isActive: false })).status).toBe(403);
    expect((await call('PATCH', `/admin/users/${upper}`, me.cookie, { role: 'FLEURISTE' })).status).toBe(403);
    expect(await activeAdmins()).toBe(1);
  });

  it('bloque l’API tant que le mot de passe imposé n’est pas remplacé', async () => {
    const me = await account();
    await db.query('UPDATE users SET must_change_password = true WHERE id = $1', [me.id]);
    const change = (newPassword: string) =>
      call('PATCH', '/auth/change-password', me.cookie, { currentPassword: PASSWORD, newPassword });

    expect((await call('GET', '/admin/users', me.cookie)).status).toBe(403);
    expect((await call('GET', '/auth/me', me.cookie)).status).toBe(200);
    for (const weak of ['Court-1!', 'douzecaracteres', PASSWORD]) {
      expect((await change(weak)).status).toBe(400);
    }
    expect((await call('GET', '/admin/users', me.cookie)).status).toBe(403);
  });

  it('rouvre l’API après un changement de mot de passe conforme', async () => {
    const me = await account();
    await db.query('UPDATE users SET must_change_password = true WHERE id = $1', [me.id]);
    const response = await fetch(`${base}/api/auth/change-password`, {
      method: 'PATCH',
      headers: { origin: ADMIN_URL, cookie: me.cookie, 'content-type': 'application/json' },
      body: JSON.stringify({ currentPassword: PASSWORD, newPassword: NEW_PASSWORD }),
    });
    const [cookie] = (response.headers.get('set-cookie') ?? '').split(';');

    expect(response.status).toBe(200);
    expect((await call('GET', '/admin/users', cookie)).status).toBe(200);
  });

  it('ne se laisse pas prendre un accès admin avec la seule session', async () => {
    const me = await account();
    const boss = await account();
    const florist = await account('FLEURISTE');
    const admin = { email: 'porte@boura.test', name: 'Porte', role: 'ADMIN', password: NEW_PASSWORD };
    const patch = (id: string, body: object) => call('PATCH', `/admin/users/${id}`, me.cookie, body);

    // Son propre mot de passe : seulement par le changement, qui demande l'ancien
    expect((await patch(me.id, { password: NEW_PASSWORD })).status).toBe(403);
    expect((await patch(me.id, { password: NEW_PASSWORD, currentPassword: PASSWORD })).status).toBe(403);
    // Créer un admin, en promouvoir un, ou reprendre celui d'un autre
    expect((await call('POST', '/admin/users', me.cookie, admin)).status).toBe(400);
    expect((await patch(florist.id, { role: 'ADMIN' })).status).toBe(400);
    expect((await patch(boss.id, { password: NEW_PASSWORD })).status).toBe(400);
    expect((await patch(boss.id, { password: NEW_PASSWORD, currentPassword: 'faux' })).status).toBe(400);
    expect(await activeAdmins()).toBe(2);

    expect((await patch(boss.id, { password: NEW_PASSWORD, currentPassword: PASSWORD })).status).toBe(200);
    expect((await patch(florist.id, { role: 'ADMIN', currentPassword: PASSWORD })).status).toBe(200);
    expect(await activeAdmins()).toBe(3);
  });

  it('compte ensemble les mots de passe faux, quel que soit l’écran', async () => {
    const me = await account();
    const wrong = () => call('PATCH', '/auth/change-password', me.cookie, { currentPassword: 'faux', newPassword: NEW_PASSWORD });
    for (let attempt = 0; attempt < 5; attempt++) expect((await wrong()).status).toBe(400);

    expect((await wrong()).status).toBe(429);
    const created = await call('POST', '/admin/users', me.cookie, {
      email: 'porte@boura.test', name: 'Porte', role: 'ADMIN', password: NEW_PASSWORD, currentPassword: PASSWORD,
    });
    expect(created.status).toBe(429);
  });

  const signIn = (email: string, password = PASSWORD) => fetch(`${base}/api/auth/login`, {
    method: 'POST',
    headers: { origin: ADMIN_URL, 'content-type': 'application/json' },
    body: JSON.stringify({ email, password }),
  });

  it('ignore les majuscules d’une adresse, même sur un compte ancien', async () => {
    const me = await account();
    await db.query(`UPDATE users SET email = 'Ancien.Compte@boura.test' WHERE id = $1`, [me.id]);
    expect((await signIn('ancien.compte@BOURA.test')).status).toBe(200);
    expect((await signIn('inconnu@boura.test')).status).toBe(401);

    const member = { name: 'Double', role: 'FLEURISTE', password: NEW_PASSWORD };
    const taken = await call('POST', '/admin/users', me.cookie, { ...member, email: 'ANCIEN.compte@boura.test' });
    expect(taken.status).toBe(409);
    const created = await call('POST', '/admin/users', me.cookie, { ...member, email: 'Nouvelle@Boura.test' });
    expect(created.body.email).toBe('nouvelle@boura.test');
    // La même adresse écrite autrement ne ferme pas les sessions
    expect((await call('PATCH', `/admin/users/${me.id}`, me.cookie, { email: 'ancien.compte@boura.test' })).status).toBe(200);
    expect((await call('GET', '/auth/me', me.cookie)).status).toBe(200);
  });

  it('renomme un compte qui a un jumeau à la casse près, sans toucher son adresse', async () => {
    const me = await account();
    const old = await account('FLEURISTE');
    const twin = await account('FLEURISTE');
    await db.query(`UPDATE users SET email = 'Nour@boura.test' WHERE id = $1`, [old.id]);
    await db.query(`UPDATE users SET email = 'nour@boura.test' WHERE id = $1`, [twin.id]);

    const renamed = await call('PATCH', `/admin/users/${old.id}`, me.cookie, { email: 'Nour@boura.test', name: 'Nour' });
    expect(renamed.status).toBe(200);
    expect(renamed.body).toMatchObject({ name: 'Nour', email: 'Nour@boura.test' });
    // Prendre l'adresse d'un autre reste refusé, quelle que soit la casse
    expect((await call('PATCH', `/admin/users/${me.id}`, me.cookie, { email: 'NOUR@boura.test' })).status).toBe(409);
  });

  it('laisse se connecter un ancien mot de passe très long', async () => {
    const me = await account();
    const long = `Aa1!${'x'.repeat(300)}`;
    await db.query(`UPDATE users SET email = 'long@boura.test', password_hash = $2 WHERE id = $1`, [me.id, await bcrypt.hash(long, 4)]);
    expect((await signIn('long@boura.test', long)).status).toBe(200);
  });

  it('refuse un nouveau mot de passe que bcrypt tronquerait', async () => {
    const me = await account();
    const long = `Aa1!${'é'.repeat(35)}`; // 39 caractères, 74 octets
    expect((await call('PATCH', '/auth/change-password', me.cookie, { currentPassword: PASSWORD, newPassword: long })).status).toBe(400);
    expect((await call('POST', '/admin/users', me.cookie, { email: 'long@boura.test', name: 'Long', role: 'FLEURISTE', password: long })).status).toBe(400);
  });

  it('répond 400, pas 500, à un identifiant ou un paramètre illisible', async () => {
    const me = await account();
    for (const path of [
      '/bouquets/abc', '/bouquets/abc/price', '/bouquets?categories[]=abc', '/bouquets?search=%00',
      '/bouquets?page=99999999999999999999', '/admin/users/abc', '/admin/bouquets?status=zzz',
    ]) {
      expect([path, (await call('GET', path, me.cookie)).status]).toEqual([path, 400]);
    }
  });

  it('impose la règle des 12 caractères et le changement à la connexion suivante', async () => {
    const me = await account();
    const other = await account('FLEURISTE');
    const flag = async (id: string) =>
      (await db.query('SELECT must_change_password FROM users WHERE id = $1', [id]))[0].must_change_password;

    expect((await call('PATCH', `/admin/users/${other.id}`, me.cookie, { password: 'Court-1!' })).status).toBe(400);
    expect((await call('PATCH', `/admin/users/${other.id}`, me.cookie, { password: NEW_PASSWORD })).status).toBe(200);
    expect(await flag(other.id)).toBe(true);

    const created = await call('POST', '/admin/users', me.cookie, {
      email: 'nouvelle@boura.test', name: 'Nouvelle', role: 'FLEURISTE', password: NEW_PASSWORD,
    });
    expect(created.body.mustChangePassword).toBe(true);
  });

  it('envoie ses accès au nouveau membre, à la création seulement et sans les enregistrer', async () => {
    const me = await account();
    const member = { email: 'acces@boura.test', name: 'Accès', role: 'COURIER', password: NEW_PASSWORD };
    const created = await call('POST', '/admin/users', me.cookie, member);
    expect(created.status).toBe(201);
    expect(sendNewMember).toHaveBeenCalledTimes(1);
    expect(sendNewMember).toHaveBeenCalledWith(expect.objectContaining({ id: created.body.id, email: member.email }), NEW_PASSWORD);
    expect(JSON.stringify(created.body)).not.toContain(NEW_PASSWORD);
    expect(JSON.stringify(await db.query('SELECT * FROM jobs'))).not.toContain(member.email);

    await call('PATCH', `/admin/users/${created.body.id}`, me.cookie, { password: 'Autre-mot-de-passe-1!' });
    await call('POST', '/admin/users', me.cookie, { ...member, email: 'ferme@boura.test', isActive: false });
    expect(sendNewMember).toHaveBeenCalledTimes(1);
  });

  it('garde le compte quand l’e-mail d’accès échoue', async () => {
    const me = await account();
    sendNewMember.mockRejectedValueOnce(new Error('Resend coupé'));
    const created = await call('POST', '/admin/users', me.cookie, {
      email: 'garde@boura.test', name: 'Gardée', role: 'ADMIN', password: NEW_PASSWORD, currentPassword: PASSWORD,
    });
    expect(created.status).toBe(201);
    expect(await db.query('SELECT 1 FROM users WHERE id = $1', [created.body.id])).toHaveLength(1);
  });

  it('refuse un second créneau actif aux mêmes jour et heures, même demandé deux fois à la fois', async () => {
    const me = await account();
    const slot = { weekday: 2, startTime: '09:00', endTime: '11:00', capacity: 5 };

    const results = await Promise.all([1, 2].map(() => call('POST', '/admin/slots', me.cookie, slot)));
    expect(results.map(({ status }) => status).sort()).toEqual([201, 409]);
    const first = results.find(({ status }) => status === 201)!.body;

    // Désactivé, il libère ses heures ; le réactiver par-dessus son remplaçant est refusé
    await call('PATCH', `/admin/slots/${first.id}`, me.cookie, { isActive: false });
    expect((await call('POST', '/admin/slots', me.cookie, slot)).status).toBe(201);
    expect((await call('PATCH', `/admin/slots/${first.id}`, me.cookie, { isActive: true })).status).toBe(409);
  });

  it('autorise le site à envoyer le jeton de suivi en en-tête', async () => {
    const response = await fetch(`${base}/api/orders/number/BOU-1`, {
      method: 'OPTIONS',
      headers: { origin: SHOP_URL, 'access-control-request-method': 'GET', 'access-control-request-headers': 'x-tracking-token' },
    });
    expect(response.headers.get('access-control-allow-headers')).toContain('x-tracking-token');
  });
});
