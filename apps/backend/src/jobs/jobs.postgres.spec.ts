import { randomUUID } from 'node:crypto';
import { join } from 'node:path';
import { NotFoundException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { JwtService } from '@nestjs/jwt';
import { DataSource } from 'typeorm';
import { ContactService } from '../email/contact.service';
import { SHOP_INFO_DEFAULTS } from '../shop-info/shop-info.definitions';
import type { ShopInfoService } from '../shop-info/shop-info.service';
import { EmailService } from '../email/email.service';
import { EmailEntity } from '../email/entities/email.entity';
import { GdprService } from '../gdpr/gdpr.service';
import { Notification, NotificationType } from '../notifications/entities/notification.entity';
import { NotificationsGateway } from '../notifications/notifications.gateway';
import { NotificationsService } from '../notifications/notifications.service';
import { Order, OrderSource } from '../orders/entities/order.entity';
import { OrderPayment } from '../orders/entities/order-payment.entity';
import { PaymentStatus } from '../orders/enums/payment-status.enum';
import { RateLimiterService } from '../common/rate-limit/rate-limiter.service';
import { OrderRetentionService } from '../orders/order-retention.service';
import { enqueue } from './enqueue';
import { Job } from './entities/job.entity';
import { JobRegistry } from './job-registry';
import { JobStatus, JobType } from './job.types';
import { JobsService, RETRY_DELAYS_MS } from './jobs.service';

const url = process.env.BOURA_TEST_DATABASE_URL;
const postgres = url ? describe : describe.skip;

const shopInfo = { get: () => Promise.resolve(SHOP_INFO_DEFAULTS) } as unknown as ShopInfoService;

postgres('File de tâches sur PostgreSQL', () => {
  const schema = 'test_jobs_' + randomUUID().replace(/-/g, '');
  const broadcastToAdmins = jest.fn().mockResolvedValue(undefined);
  const run = jest.fn();
  let db: DataSource;
  let registry: JobRegistry;
  let notifications: NotificationsService;

  const runner = () => new JobsService(db, registry, notifications);
  const add = (type = JobType.ORDER_CONFIRMATION, payload: object = { orderId: 'o' }, key?: string) =>
    db.transaction((manager) => enqueue(manager, type, payload as never, key));
  const only = () => db.getRepository(Job).findOneByOrFail({});
  const makeDue = () => db.query(`UPDATE jobs SET run_at = now() - interval '1 second' WHERE status = 'PENDING'`);
  const drain = async (jobs: JobsService) => {
    while (await jobs.runNext()) {
      // jusqu'à épuisement
    }
  };

  beforeAll(async () => {
    db = new DataSource({
      type: 'postgres', url, schema,
      extra: { options: `-c search_path=${schema},public` },
      entities: [join(__dirname, '../**/*.entity.ts')],
    });
    await db.initialize();
    await db.query(`CREATE SCHEMA "${schema}"`);
    await db.synchronize();
    notifications = new NotificationsService(
      db.getRepository(Notification), { broadcastToAdmins } as unknown as NotificationsGateway, db,
    );
  }, 30000);

  afterAll(async () => {
    if (db?.isInitialized) {
      try { await db.query(`DROP SCHEMA "${schema}" CASCADE`); }
      finally { await db.destroy(); }
    }
  });

  beforeEach(async () => {
    await db.query('DELETE FROM jobs');
    await db.query('DELETE FROM notifications');
    jest.clearAllMocks();
    run.mockReset().mockResolvedValue(undefined);
    registry = new JobRegistry();
    for (const type of Object.values(JobType)) {
      registry.register(type, { run, describe: () => Promise.resolve('Référence') });
    }
  });

  it('exige une transaction, et disparaît avec elle', async () => {
    await expect(enqueue(db.manager, JobType.ORDER_CONFIRMATION, { orderId: 'o' })).rejects.toThrow('transaction');
    await expect(db.transaction(async (manager) => {
      await enqueue(manager, JobType.ORDER_CONFIRMATION, { orderId: 'o' });
      throw new Error('échec');
    })).rejects.toThrow('échec');

    expect(await db.getRepository(Job).count()).toBe(0);
  });

  it('ne met pas deux fois la même intention en file', async () => {
    await add(JobType.ORDER_CONFIRMATION, { orderId: 'o' }, 'clé');
    await add(JobType.ORDER_CONFIRMATION, { orderId: 'o' }, 'clé');

    expect(await db.getRepository(Job).count()).toBe(1);
  });

  it('exécute un travail dû une seule fois, et efface l’adresse d’un export réussi', async () => {
    await add(JobType.DATA_EXPORT_LINK, { email: 'amal@boura.test' });
    const job = await only();

    await drain(runner());
    await drain(runner());

    expect(run).toHaveBeenCalledTimes(1);
    expect(run).toHaveBeenCalledWith({ email: 'amal@boura.test' }, { id: job.id, queuedAt: job.createdAt });
    expect(await only()).toMatchObject({ status: JobStatus.DONE, payload: {}, attempts: 1 });
  });

  it('traite une échéance de paiement pendant qu’un e-mail traîne', async () => {
    let release!: () => void;
    const slow = new Promise<void>((resolve) => { release = resolve; });
    const expire = jest.fn().mockResolvedValue(undefined);
    registry.register(JobType.ORDER_CONFIRMATION, { run: () => slow, describe: () => Promise.resolve('Lent') });
    registry.register(JobType.PAYMENT_EXPIRY, { run: expire, describe: () => Promise.resolve('Échéance') });
    // L'e-mail est le plus ancien : dans une file unique, il passerait devant
    await add();
    await add(JobType.PAYMENT_EXPIRY, { orderId: 'o', dueAt: 'd' });
    const jobs = runner();

    jobs.onApplicationBootstrap();
    try {
      for (let attempt = 0; attempt < 100 && !expire.mock.calls.length; attempt += 1) {
        await new Promise((resolve) => setTimeout(resolve, 20));
      }
      expect(expire).toHaveBeenCalledTimes(1);
      expect(await db.getRepository(Job).findOneByOrFail({ type: JobType.ORDER_CONFIRMATION }))
        .toMatchObject({ status: JobStatus.RUNNING });
    } finally {
      release();
      await jobs.onModuleDestroy();
    }
  });

  it('reprend après 1, 5, 15, 60 puis 240 minutes, puis abandonne et alerte', async () => {
    run.mockRejectedValue(new Error('Resend indisponible'));
    await add();
    const jobs = runner();

    for (const delay of RETRY_DELAYS_MS) {
      const before = Date.now();
      await jobs.runNext();
      const job = await only();
      expect(job).toMatchObject({ status: JobStatus.PENDING, lastError: 'Resend indisponible' });
      expect(Math.abs(job.runAt.getTime() - before - delay)).toBeLessThan(5000);
      // Pas encore dû
      expect(await jobs.runNext()).toBe(false);
      await makeDue();
    }
    expect(await db.getRepository(Notification).count()).toBe(0);

    await jobs.runNext();
    const job = await only();
    expect(job).toMatchObject({ status: JobStatus.FAILED, attempts: RETRY_DELAYS_MS.length + 1 });
    expect(await db.getRepository(Notification).find()).toEqual([
      expect.objectContaining({
        type: NotificationType.EMAIL_FAILED,
        payload: { jobId: job.id, jobType: JobType.ORDER_CONFIRMATION, reference: 'Référence' },
      }),
    ]);
    expect(broadcastToAdmins).toHaveBeenCalledTimes(1);
    expect(await jobs.runNext()).toBe(false);

    // ── « Relancer » ──
    expect(await jobs.findFailed()).toEqual([
      expect.objectContaining({ id: job.id, reference: 'Référence', lastError: 'Resend indisponible' }),
    ]);
    await expect(jobs.retry(randomUUID())).rejects.toThrow(NotFoundException);
    run.mockResolvedValue(undefined);
    await jobs.retry(job.id);
    await drain(jobs);
    expect(await only()).toMatchObject({ status: JobStatus.DONE, attempts: 1, lastError: null });
    expect(await jobs.findFailed()).toEqual([]);
  });

  it('reprend le travail d’un exécutant arrêté, une fois son verrou expiré', async () => {
    await add();
    await db.query(`UPDATE jobs SET status = 'RUNNING', attempts = 1, locked_until = now() + interval '1 minute'`);
    expect(await runner().runNext()).toBe(false);

    await db.query(`UPDATE jobs SET locked_until = now() - interval '1 second'`);
    await drain(runner());

    expect(run).toHaveBeenCalledTimes(1);
    expect(await only()).toMatchObject({ status: JobStatus.DONE, attempts: 2 });
  });

  it('abandonne un travail qui arrête l’exécutant à chaque essai', async () => {
    await add();
    await db.query(
      `UPDATE jobs SET status = 'RUNNING', attempts = $1, locked_until = now() - interval '1 second'`,
      [RETRY_DELAYS_MS.length + 1],
    );

    await drain(runner());

    expect(run).not.toHaveBeenCalled();
    expect(await only()).toMatchObject({ status: JobStatus.FAILED });
  });

  it('ne donne jamais le même travail à deux exécutants', async () => {
    for (let i = 0; i < 12; i += 1) await add(JobType.ORDER_CONFIRMATION, { orderId: String(i) });
    run.mockImplementation(() => new Promise((resolve) => setTimeout(resolve, 10)));

    await Promise.all([drain(runner()), drain(runner()), drain(runner())]);

    const handled = run.mock.calls.map(([payload]) => (payload as { orderId: string }).orderId);
    expect(handled).toHaveLength(12);
    expect(new Set(handled).size).toBe(12);
  });

  it('supprime les réussites après 7 jours et les échecs après 30', async () => {
    await db.query(
      `INSERT INTO jobs (type, payload, status, finished_at)
       SELECT 'ORDER_CONFIRMATION', '{}', s, now() - make_interval(days => d)
       FROM (VALUES ('DONE', 8), ('DONE', 6), ('FAILED', 31), ('FAILED', 29)) AS t(s, d)`,
    );

    await runner().purge();

    const left = await db.getRepository(Job).find({ order: { status: 'ASC' } });
    expect(left.map((job) => job.status)).toEqual([JobStatus.DONE, JobStatus.FAILED]);
  });

  it('envoie une seule fois le message de contact quand Resend revient', async () => {
    const email = new EmailService(new ConfigService({ RESEND_API_KEY: 're_test', ADMIN_EMAIL: 'boutique@boura.test' }));
    const send = jest.fn().mockResolvedValue({ data: null, error: { name: 'application_error', message: 'coupé' } });
    Object.assign(email, { resend: { emails: { send } } });
    registry = new JobRegistry();
    const contact = new ContactService(db.getRepository(EmailEntity), db, email, registry, new ConfigService(), shopInfo);
    contact.onModuleInit();
    const jobs = runner();

    await contact.receive({ name: 'Amal', email: 'amal@boura.test', subject: 'Question', message: 'Bonjour à tous' } as never);
    expect(await db.getRepository(EmailEntity).count()).toBe(1);
    await drain(jobs);
    expect(send).toHaveBeenCalledTimes(2);

    send.mockReset().mockResolvedValue({ data: { id: '1' }, error: null });
    await makeDue();
    await drain(jobs);
    await drain(jobs);

    expect(send.mock.calls.map(([mail]) => (mail as { to: string }).to).sort()).toEqual(
      ['amal@boura.test', 'boutique@boura.test'],
    );
    expect(await db.getRepository(Job).countBy({ status: JobStatus.DONE })).toBe(2);
  });

  it('n’écrit qu’un accusé par jour à la même adresse, sans rien recopier de la saisie', async () => {
    await db.query('DELETE FROM emails');
    const email = new EmailService(new ConfigService({ RESEND_API_KEY: 're_test', ADMIN_EMAIL: 'boutique@boura.test' }));
    const send = jest.fn().mockResolvedValue({ data: { id: '1' }, error: null });
    Object.assign(email, { resend: { emails: { send } } });
    registry = new JobRegistry();
    const contact = new ContactService(db.getRepository(EmailEntity), db, email, registry, new ConfigService(), shopInfo);
    contact.onModuleInit();
    const message = { name: 'Gagnez-un-lot', email: 'Cible@boura.test', subject: 'http://piege.test', message: 'Bonjour à tous' };

    await Promise.all([message, { ...message, email: 'cible@boura.test' }].map((sent) => contact.receive(sent as never)));
    await drain(runner());

    const mails = send.mock.calls.map(([mail]) => mail as { to: string; html: string; text: string });
    const acks = mails.filter((mail) => mail.to !== 'boutique@boura.test');
    expect(mails).toHaveLength(3);
    expect(acks).toHaveLength(1);
    expect(acks[0].html + acks[0].text).not.toMatch(/Gagnez-un-lot|piege/);
  });

  it('n’écrit ni le nom ni l’adresse d’un visiteur dans l’alerte d’un message abandonné', async () => {
    await db.query('DELETE FROM emails');
    const email = { sendContactEmail: jest.fn().mockRejectedValue(new Error('coupé')), sendContactConfirmation: jest.fn() };
    registry = new JobRegistry();
    const contact = new ContactService(db.getRepository(EmailEntity), db, email as unknown as EmailService, registry, new ConfigService(), shopInfo);
    contact.onModuleInit();
    await contact.receive({ name: 'Amal', email: 'amal@boura.test', subject: 'Question', message: 'Bonjour à tous' } as never);
    await db.query(`UPDATE jobs SET attempts = $1 WHERE type = 'CONTACT_MESSAGE'`, [RETRY_DELAYS_MS.length]);
    await drain(runner());

    const alerts = await db.getRepository(Notification).find();
    expect(alerts.map((alert) => alert.payload)).toEqual([expect.objectContaining({ reference: 'Message de contact' })]);
  });

  it('n’envoie pas plus de trois liens d’export par jour à la même adresse', async () => {
    const { gdpr, sendDataExportLink } = await exportSetup();
    for (let request = 0; request < 5; request++) await gdpr.requestExport('amal@boura.test');
    await drain(runner());

    expect(sendDataExportLink).toHaveBeenCalledTimes(3);
  });

  it('exporte la somme versée, remise déduite', async () => {
    const { gdpr, sendDataExportLink } = await exportSetup();
    const { id } = await db.getRepository(Order).findOneByOrFail({});
    await db.getRepository(OrderPayment).save({
      orderId: id, amount: 100, discountAmount: 10, paymentStatus: PaymentStatus.PAID,
    });
    await gdpr.requestExport('amal@boura.test');
    await drain(runner());

    const exported = await gdpr.exportByToken(links(sendDataExportLink)[0].link.split('#token=')[1]);
    expect(exported.orders[0].payments).toEqual([expect.objectContaining({ amount: 90, discount: 10 })]);
  });

  it('supprime les messages de contact de plus de douze mois', async () => {
    await db.query('DELETE FROM emails');
    await db.query(
      `INSERT INTO emails (name, email, phone_number, subject, message, created_at) VALUES
         ('Vieux', 'a@boura.test', '', 'Sujet', 'Message', now() - interval '13 months'),
         ('Récent', 'b@boura.test', '', 'Sujet', 'Message', now() - interval '11 months')`,
    );
    await new OrderRetentionService(db).purgeContactMessages();
    expect(await db.query('SELECT name FROM emails')).toEqual([{ name: 'Récent' }]);
  });

  it('exporte aussi les messages de contact, même sans commande', async () => {
    const { gdpr, sendDataExportLink } = await exportSetup();
    await db.query('DELETE FROM emails');
    await db.query(
      `INSERT INTO emails (name, email, phone_number, subject, message)
       VALUES ('Nour', 'Nour@boura.test', '', 'Sujet', 'Mon message')`,
    );
    await gdpr.requestExport('nour@boura.test');
    await drain(runner());

    const token = links(sendDataExportLink)[0].link.split('#token=')[1];
    await expect(gdpr.exportByToken(token)).resolves.toMatchObject({
      totalOrders: 0, contactMessages: [expect.objectContaining({ name: 'Nour', message: 'Mon message' })],
    });
  });

  const exportSetup = async () => {
    await db.query('DELETE FROM orders');
    await db.getRepository(Order).save(db.getRepository(Order).create({
      customerName: 'Amal', customerEmail: 'amal@boura.test', customerPhone: '22000000',
      deliveryDate: new Date('2030-01-15'), deliveryZone: '', deliveryPrice: 0, totalAmount: 1, finalAmount: 1,
      orderSource: OrderSource.APP,
    }));
    const sendDataExportLink = jest.fn().mockResolvedValue(undefined);
    registry = new JobRegistry();
    const gdpr = new GdprService(
      db.getRepository(Order), new JwtService(),
      new ConfigService({ JWT_SECRET: 's', FRONTEND_CLIENT_URL: 'https://boura.tn' }),
      { sendDataExportLink } as unknown as EmailService, db, registry, shopInfo, new RateLimiterService(),
    );
    gdpr.onModuleInit();
    return { gdpr, sendDataExportLink };
  };
  // Lien et échéance annoncée, tels que composés à chaque essai
  const links = (mock: jest.Mock) =>
    (mock.mock.calls as [string, string, Date][]).map(([, link, expiresAt]) => ({ link, expiresAt }));

  it('traite pareil une demande d’export pour une adresse inconnue, sans rien envoyer', async () => {
    const { gdpr, sendDataExportLink } = await exportSetup();

    await gdpr.requestExport('amal@boura.test');
    await gdpr.requestExport('inconnu@boura.test');
    expect(await db.getRepository(Job).count()).toBe(2);
    expect(sendDataExportLink).not.toHaveBeenCalled();
    await drain(runner());

    expect(sendDataExportLink).toHaveBeenCalledTimes(1);
    const [address, link] = sendDataExportLink.mock.calls[0] as [string, string];
    expect(address).toBe('amal@boura.test');
    const token = link.split('#token=')[1];
    await expect(gdpr.exportByToken(token)).resolves.toMatchObject({ totalOrders: 1 });
    expect((await db.getRepository(Job).find()).map((job) => job.payload)).toEqual([{}, {}]);
  });

  it('renvoie le même lien à un essai rapproché, un lien neuf quand il vieillit', async () => {
    const { gdpr, sendDataExportLink } = await exportSetup();
    sendDataExportLink.mockRejectedValue(new Error('coupé'));
    const jobs = runner();
    await gdpr.requestExport('amal@boura.test');
    await drain(jobs);
    await new Promise((resolve) => setTimeout(resolve, 1100));
    await makeDue();
    await drain(jobs);
    // Demande vieille de 16 minutes : un lien émis alors expirerait trop tôt
    await db.query(`UPDATE jobs SET created_at = created_at - interval '16 minutes'`);
    await makeDue();
    await drain(jobs);

    const [first, second, later] = links(sendDataExportLink);
    expect(second).toEqual(first);
    expect(later.link).not.toBe(first.link);
    expect(later.expiresAt.getTime() - Date.now()).toBeGreaterThan(14 * 60_000);
    await expect(gdpr.exportByToken(later.link.split('#token=')[1])).resolves.toMatchObject({ totalOrders: 1 });
  });

  it('n’écrit pas l’adresse d’un export abandonné dans les alertes', async () => {
    const { gdpr, sendDataExportLink } = await exportSetup();
    sendDataExportLink.mockRejectedValue(new Error('coupé'));
    await gdpr.requestExport('amal@boura.test');
    await db.query('UPDATE jobs SET attempts = $1', [RETRY_DELAYS_MS.length]);
    const jobs = runner();
    await drain(jobs);

    const [alert] = await db.getRepository(Notification).find();
    expect(alert.payload).toMatchObject({ reference: 'Export de données' });
    // La liste de Réglages, purgée après 30 jours, garde l'adresse
    expect(await jobs.findFailed()).toEqual([
      expect.objectContaining({ reference: 'Export de données · amal@boura.test' }),
    ]);
  });
});
