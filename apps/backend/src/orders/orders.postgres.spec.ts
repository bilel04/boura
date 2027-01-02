import { Shop } from '../common/shop';
import { BouquetsService } from '../bouquets/bouquets.service';
import { Bouquet, BouquetStatus } from '../bouquets/entities/bouquet.entity';
import { BouquetComposition } from '../bouquets/entities/bouquet-composition.entity';
import { CategoriesService } from '../categories/categories.service';
import { Category } from '../categories/entities/category.entity';
import { Color } from '../colors/entities/color.entity';
import { Setting } from '../settings/entities/setting.entity';
import { PaymentsService } from '../payments/payments.service';
import { CashJournalService } from '../payments/cash-journal.service';
import { SettingsService } from '../settings/settings.service';
import { PaymentStatus } from './enums/payment-status.enum';
import { randomUUID } from 'node:crypto';
import { join } from 'node:path';
import { ConfigService } from '@nestjs/config';
import { OrderConfirmationJob } from './order-confirmation.job';
import { orderReceivedText, type OrderReceivedPayload } from '../email/templates/order-received.template';
import { ShopInfoService } from '../shop-info/shop-info.service';
import { SHOP_INFO_DEFAULTS } from '../shop-info/shop-info.definitions';
import { OrderMessageJob } from './order-message.job';
import { MoneyTransfer, TransferService, TransferStatus } from '../payments/entities/money-transfer.entity';
import { Job } from '../jobs/entities/job.entity';
import { JobRegistry } from '../jobs/job-registry';
import { JobType } from '../jobs/job.types';
import { Test } from '@nestjs/testing';
import { getRepositoryToken } from '@nestjs/typeorm';
import { DataSource, Like } from 'typeorm';
import { DeliveryZonesService } from '../delivery-zones/delivery-zones.service';
import { DeliveryZone } from '../delivery-zones/entities/delivery-zone.entity';
import { EmailService } from '../email/email.service';
import { ProductsService } from '../products/products.service';
import { User } from '../users/entities/user.entity';
import { DashboardService } from '../dashboard/dashboard.service';
import { Notification, NotificationType } from '../notifications/entities/notification.entity';
import { NotificationsService } from '../notifications/notifications.service';
import { NotificationsGateway } from '../notifications/notifications.gateway';
import { SessionsService } from '../auth/sessions.service';
import { Product } from '../products/entities/product.entity';
import { StockMovement } from '../products/entities/stock-movements/stock-movements.entity';
import { OrderPayment, PaymentMethod, PaymentType } from './entities/order-payment.entity';
import { OrderRefund } from './entities/order-refund.entity';
import { shopDay } from '../common/shop-day';
import { OrderItem, ProductType } from './entities/order-item.entity';
import { DeliveryType, Order, OrderSource, OrderStatus, PaymentChoice } from './entities/order.entity';
import { OrderLifecycleService } from './order-lifecycle.service';
import { OrderQueriesService } from './order-queries.service';
import { OrderEntryService } from './order-entry.service';
import { OrderRetentionService } from './order-retention.service';
import { buildWebOrderLines } from './web-order-lines';
import { SlotsService } from '../slots/slots.service';
import { PaymentDetailsService } from '../payments/payment-details.service';
import { ReauthService } from '../auth/reauth.service';
import { DeliverySlot } from '../slots/entities/delivery-slot.entity';
import { addDays, weekdayOf } from '../slots/slot-rules';
import { syncBouquetStock } from '../bouquets/stock-status';
import { StockService } from '../stock/stock.service';
import { WorkshopService } from './workshop.service';
import { Role } from '../users/entities/user.entity';

const url = process.env.BOURA_TEST_DATABASE_URL;
const postgres = url ? describe : describe.skip;

postgres('Confirmation sur PostgreSQL', () => {
  const schema = 'test_orders_' + randomUUID().replace(/-/g, '');
  let db: DataSource;
  let lifecycle: OrderLifecycleService;
  let slotsService: SlotsService;
  let queries: OrderQueriesService;
  let entry: OrderEntryService;
  const webSlots = new Map<number, string>();
  /** Une date ouverte à la réservation en ligne, avec son créneau. */
  const booking = (inDays = 2) => {
    const deliveryDate = addDays(shopDay(), inDays);
    return { deliveryDate, slotId: webSlots.get(weekdayOf(deliveryDate))! };
  };
  const broadcastToAdmins = jest.fn().mockResolvedValue(undefined);
  const broadcastWorkshopChanged = jest.fn().mockResolvedValue(undefined);
  const paymentsService = () => new PaymentsService(
    db.getRepository(OrderPayment), db.getRepository(Order), db,
  );
  const cashJournal = () => new CashJournalService(db.getRepository(OrderPayment), db.getRepository(OrderRefund));
  const productsService = () => new ProductsService(
    db.getRepository(Product), db.getRepository(StockMovement), db, new StockService(db),
  );

  async function entryService(source: DataSource) {
    const module = await Test.createTestingModule({
      providers: [
        OrderEntryService,
        StockService,
        { provide: SlotsService, useValue: new SlotsService(source, new SettingsService(source.getRepository(Setting))) },
        { provide: SettingsService, useValue: new SettingsService(source.getRepository(Setting)) },
        { provide: PaymentDetailsService, useValue: new PaymentDetailsService(source.getRepository(Setting), source, {} as ReauthService) },
        { provide: DataSource, useValue: source },
        { provide: PaymentsService, useValue: {} },
        {
          provide: NotificationsService,
          useValue: new NotificationsService(
            source.getRepository(Notification), { broadcastToAdmins, broadcastWorkshopChanged } as unknown as NotificationsGateway, source,
          ),
        },
        {
          provide: DeliveryZonesService,
          useValue: new DeliveryZonesService(source.getRepository(DeliveryZone)),
        },
      ],
    }).compile();
    return module.get(OrderEntryService);
  }

  beforeAll(async () => {
    db = new DataSource({
      type: 'postgres', url, schema,
      extra: { options: `-c search_path=${schema},public` },
      entities: [join(__dirname, '../**/*.entity.ts')],
    });
    await db.initialize();
    await db.query(`CREATE SCHEMA "${schema}"`);
    await db.synchronize();
    // Un créneau par jour, assez large pour toutes les commandes en ligne des tests
    for (let weekday = 0; weekday < 7; weekday++) {
      const slot = await db.manager.save(DeliverySlot, {
        weekday, startTime: '09:00', endTime: '12:00', capacity: 1000,
      });
      webSlots.set(weekday, slot.id);
    }
    const module = await Test.createTestingModule({
      providers: [
        OrderEntryService,
        OrderLifecycleService,
        OrderQueriesService,
        StockService,
        { provide: SlotsService, useValue: new SlotsService(db, new SettingsService(db.getRepository(Setting))) },
        { provide: PaymentsService, useFactory: paymentsService },
        { provide: SettingsService, useFactory: () => new SettingsService(db.getRepository(Setting)) },
        { provide: PaymentDetailsService, useFactory: () => new PaymentDetailsService(db.getRepository(Setting), db, {} as ReauthService) },
        { provide: DataSource, useValue: db },
        { provide: getRepositoryToken(Order), useValue: db.getRepository(Order) },
        {
          provide: NotificationsService,
          useValue: new NotificationsService(
            db.getRepository(Notification), { broadcastToAdmins, broadcastWorkshopChanged } as unknown as NotificationsGateway, db,
          ),
        },
        { provide: DeliveryZonesService, useValue: new DeliveryZonesService(db.getRepository(DeliveryZone)) },
      ],
    }).compile();
    lifecycle = module.get(OrderLifecycleService);
    queries = module.get(OrderQueriesService);
    entry = module.get(OrderEntryService);
    slotsService = module.get(SlotsService);
  }, 30000);

  afterAll(async () => {
    if (db?.isInitialized) {
      try { await db.query(`DROP SCHEMA "${schema}" CASCADE`); }
      finally { await db.destroy(); }
    }
  });

  it('a phone pickup sells the promoted bouquet at its displayed price and debits its composition once', async () => {
    const catalog = new BouquetsService(
      db.getRepository(Bouquet), db.getRepository(BouquetComposition),
      db.getRepository(Product), db.getRepository(Category),
      new SettingsService(db.getRepository(Setting)), db.getRepository(Color),
    );
    const category = await db.manager.save(db.manager.create(Category, { name: 'Fleurs de saison' }));
    const rose = await db.manager.save(Product, {
      name: 'Rose rose', description: '', price: 5, stockQuantity: 12, stockAlertThreshold: 0,
    });
    const bouquet = await catalog.create({
      categoryId: category.id, name: 'Rose de décembre', description: 'Trois roses de saison',
      price: 25, compareAtPrice: 30, status: BouquetStatus.AVAILABLE,
      compositions: [{ productId: rose.id, quantity: 3 }],
    });
    const computed = await catalog.create({
      categoryId: category.id, name: 'Rose au prix calculé', description: 'Deux roses de saison',
      compositions: [{ productId: rose.id, quantity: 2 }],
    });
    const detail = await catalog.findBySlug(bouquet.slug!);
    const page = await catalog.findAllAdmin({ sortBy: 'price', order: 'ASC', page: 1, limit: 1, categoryId: category.id });
    expect(page.total).toBe(2);
    expect(page.data[0].id).toBe(computed.id);
    expect(page.data[0].effectivePrice).toBe(10);
    const categoryService = new CategoriesService(db.getRepository(Category), db.getRepository(Bouquet));
    const linked = await categoryService.findBouquetsByCategory(category.id);
    expect(linked).toEqual(expect.arrayContaining([
      expect.objectContaining({ id: bouquet.id, price: 25 }),
      expect.objectContaining({ id: computed.id, price: 10 }),
    ]));
    await expect(categoryService.remove(category.id)).rejects.toThrow('2 bouquets');
    await expect(categoryService.update(category.id, { isActive: false })).rejects.toThrow('2 bouquets');
    expect((await categoryService.findOne(category.id)).isActive).toBe(true);

    const inactive = await categoryService.create({ name: 'Archivée', isActive: false });
    await expect(catalog.create({
      categoryId: inactive.id, name: 'Bouquet hors catalogue', description: 'Catégorie indisponible',
      price: 20,
    })).rejects.toThrow('catégorie active');

    const adminPromotion = await catalog.findOne(bouquet.id);
    expect(adminPromotion.effectivePrice).toBe(detail.effectivePrice);

    const missingComponent = {
      categoryId: category.id, name: 'Bouquet à refuser', description: 'Produit absent du catalogue',
      price: 15, compositions: [{ productId: randomUUID(), quantity: 1 }],
    };
    await expect(catalog.create(missingComponent)).rejects.toThrow('introuvable');
    expect(await db.manager.countBy(Bouquet, { name: missingComponent.name })).toBe(0);
    const { data: [match] } = await catalog.searchAdmin(detail.name, 1, 10);
    expect(Number(detail.compareAtPrice)).toBe(30);
    expect(detail.effectivePrice).toBe(25);
    expect(match).toMatchObject({ id: bouquet.id, calculatedPrice: detail.effectivePrice });

    const draft = await entry.createDraft({
      customerName: 'Client test', customerPhone: '20000000', deliveryDate: '2026-12-15',
      deliveryType: DeliveryType.MAGASIN, orderSource: OrderSource.PHONE,
    }, randomUUID());
    const payments = paymentsService();
    const deposit = await payments.recordDeposit(draft.id, {
      amount: 20, paymentMethod: PaymentMethod.CASH,
    });
    expect(deposit.paymentType).toBe(PaymentType.DEPOSIT);
    const reserved = await db.manager.findOneByOrFail(Order, { id: draft.id });
    expect(reserved.status).toBe(OrderStatus.DRAFT);
    const reservationHistory = (await queries.findOne(draft.id)).statusHistory;
    expect(reservationHistory).toEqual([
      { status: OrderStatus.DRAFT, changedAt: expect.any(String), by: expect.any(String) },
    ]);
    expect(Number(reserved.depositAmount)).toBe(20);
    expect(Number(reserved.paidAmount)).toBe(20);
    expect(await db.manager.findOneByOrFail(Product, { id: rose.id })).toMatchObject({ stockQuantity: 12 });
    expect(await db.manager.countBy(StockMovement, { productId: rose.id })).toBe(0);

    const confirmation = {
      items: [{ productType: ProductType.BOUQUET, bouquetId: match.id, bouquetName: match.name,
        quantity: 2, unitPrice: match.calculatedPrice }],
      paymentAmount: 0, paymentStatus: PaymentStatus.PENDING,
    };
    await expect(entry.confirmDraftWithItems(draft.id, {
      ...confirmation, paymentAmount: 31,
    })).rejects.toThrow('dépasse le solde');
    expect((await queries.findOne(draft.id)).statusHistory).toEqual(reservationHistory);

    const attempts = await Promise.allSettled([
      entry.confirmDraftWithItems(draft.id, confirmation),
      entry.confirmDraftWithItems(draft.id, confirmation),
    ]);
    expect(attempts.map(({ status }) => status).sort()).toEqual(['fulfilled', 'rejected']);
    const sale = await db.manager.findOneByOrFail(Order, { id: draft.id });
    expect(sale.orderSource).toBe(OrderSource.PHONE);
    expect(sale.deliveryType).toBe(DeliveryType.MAGASIN);
    expect(sale.status).toBe(OrderStatus.CONFIRMED);
    expect((await queries.findOne(draft.id)).statusHistory).toEqual([
      ...(reservationHistory ?? []),
      { status: OrderStatus.CONFIRMED, changedAt: expect.any(String) },
    ]);
    expect(sale.paymentStatus).toBe(PaymentStatus.PARTIAL);
    expect(Number(sale.finalAmount)).toBe(50);
    expect(Number(sale.finalAmount) - Number(sale.paidAmount)).toBe(30);
    expect(await db.manager.findOneByOrFail(Product, { id: rose.id })).toMatchObject({ stockQuantity: 12 });
    await lifecycle.updateStatus(draft.id, { status: OrderStatus.PREPARING });
    expect(await db.manager.findOneByOrFail(Product, { id: rose.id })).toMatchObject({ stockQuantity: 6 });

    const settle = { amount: 30, paymentMethod: PaymentMethod.CARD, paymentStatus: PaymentStatus.PAID };
    const balance = await payments.recordPayment(draft.id, settle);
    await expect(payments.recordPayment(draft.id, settle)).rejects.toThrow('dépasser le solde');
    const paid = await db.manager.findOneByOrFail(Order, { id: draft.id });
    expect(paid.paymentStatus).toBe(PaymentStatus.PAID);
    expect(Number(paid.paidAmount)).toBe(50);
    expect(await db.manager.findOneByOrFail(Product, { id: rose.id })).toMatchObject({ stockQuantity: 6 });
    expect(await db.manager.findBy(StockMovement, { productId: rose.id })).toEqual([
      expect.objectContaining({
        movementType: 'OUT', quantity: 6, previousQuantity: 12, newQuantity: 6,
        reason: `Commande ${sale.orderNumber} : sortie de stock`,
      }),
    ]);

    // Les reçus produits par les deux services sont placés de part et d'autre
    // de minuit à Tunis pour vérifier la ventilation réelle du journal.
    await db.manager.update(OrderPayment, deposit.id, { paidAt: new Date('2026-12-13T22:59:00Z') });
    await db.manager.update(OrderPayment, balance.id, { paidAt: new Date('2026-12-13T23:00:00Z') });
    const history = await payments.findByOrder(draft.id);
    expect(history.map(({ amount, paymentType }) => [Number(amount), paymentType])).toEqual([
      [20, PaymentType.DEPOSIT], [30, PaymentType.PAYMENT],
    ]);
    const journalDeposit = await cashJournal().getDailyPayments('2026-12-13');
    const journalBalance = await cashJournal().getDailyPayments('2026-12-14');
    expect(journalDeposit.totalCollected).toBe(20);
    expect(journalDeposit.orders).toMatchObject([{ id: draft.id, paymentLabel: 'Acompte' }]);
    expect(journalBalance.totalCollected).toBe(30);
    expect(journalBalance.orders).toMatchObject([{ id: draft.id, paymentLabel: 'Payé', remainingAmount: 0 }]);

    const secondDraft = await entry.createDraft({
      customerName: 'Autre client', customerPhone: '20000001', deliveryDate: '2026-12-15',
      deliveryType: DeliveryType.MAGASIN, orderSource: OrderSource.PHONE,
    }, randomUUID());
    await payments.recordDeposit(secondDraft.id, { amount: 20 });
    const secondSale = await entry.confirmDraftWithItems(secondDraft.id, {
      ...confirmation,
      paymentAmount: 30,
      paymentStatus: PaymentStatus.PAID,
      paymentMethod: PaymentMethod.CARD,
      paymentNotes: 'Terminal comptoir',
    });
    expect(secondSale.paymentStatus).toBe(PaymentStatus.PAID);
    expect(Number(secondSale.paidAmount)).toBe(50);
    const secondHistory = await payments.findByOrder(secondDraft.id);
    expect(secondHistory).toHaveLength(2);
    expect(secondHistory.map(({ amount, paymentMethod, paymentType }) => [
      Number(amount), paymentMethod, paymentType,
    ])).toEqual(expect.arrayContaining([
      [20, PaymentMethod.CASH, PaymentType.DEPOSIT],
      [30, PaymentMethod.CARD, PaymentType.PAYMENT],
    ]));
    expect(secondHistory.find(({ paymentType }) => paymentType === PaymentType.PAYMENT)?.notes)
      .toBe('Terminal comptoir');
  });

  async function pendingSale(stockQuantity: number) {
    const product = await db.manager.save(Product, {
      name: 'Rose', description: '', price: 5, stockQuantity, stockAlertThreshold: 0,
    });
    const order = await db.manager.save(db.manager.create(Order, {
      customerName: 'Client', customerEmail: 'client@example.test', customerPhone: '20000000',
      deliveryDate: new Date(), deliveryType: DeliveryType.MAGASIN,
      deliveryZone: '', deliveryPrice: 0, totalAmount: 10, finalAmount: 10,
    }));
    await db.manager.save(OrderItem, {
      orderId: order.id, bouquetName: 'Composition', productType: ProductType.CUSTOM,
      quantity: 2, unitPrice: 5, subtotal: 10,
      customComposition: [{ productId: product.id, productName: product.name, quantity: 1, unitPrice: 5 }],
    });
    return { order, product };
  }

  it('réserve l’historique initial d’une commande en ligne au backoffice', async () => {
    const { product } = await pendingSale(5);
    const order = await entry.create({
      clientRequestId: randomUUID(),
      customerName: 'Client', customerEmail: 'client@example.test', customerPhone: '20000000',
      deliveryType: DeliveryType.MAGASIN, deliveryZone: '', ...booking(),
      items: [{
        productType: ProductType.CUSTOM, bouquetName: 'Composition', quantity: 1, unitPrice: 5,
        customComposition: [{ productId: product.id, productName: product.name, quantity: 1, unitPrice: 5 }],
      }],
    });
    expect(order.statusHistory).toBeUndefined();
    const tracked = await queries.findByOrderNumberWithToken(order.orderNumber, order.verificationToken);
    expect(tracked).not.toBeNull();
    expect(tracked).not.toHaveProperty('statusHistory');
    expect((await queries.findOne(order.id)).statusHistory).toEqual([
      { status: OrderStatus.PENDING, changedAt: expect.any(String) },
    ]);
  });

  it('enregistre une vente, un paiement carte partiel et le débit de stock dans la même transaction', async () => {
    const { product } = await pendingSale(3);
    const dto = {
      customerName: 'Client comptoir',
      customerPhone: '20000000',
      deliveryType: DeliveryType.MAGASIN,
      deliveryDate: '2026-12-15',
      orderSource: OrderSource.MAGASIN,
      items: [{
        productType: ProductType.CUSTOM,
        bouquetName: 'Composition',
        quantity: 2,
        unitPrice: 15,
        customComposition: [
          { productId: product.id, productName: product.name, quantity: 1, unitPrice: 5 },
        ],
      }],
      discountAmount: 5,
      discountNotes: 'Cliente fidèle',
      paymentAmount: 10,
      paymentStatus: PaymentStatus.PARTIAL,
      paymentMethod: PaymentMethod.CARD,
    };
    const adminId = randomUUID();
    const before = await db.manager.count(Order);
    await expect(entry.createWalkIn({ ...dto, paymentStatus: PaymentStatus.PAID }, adminId))
      .rejects.toThrow('ne correspond pas au statut du paiement');
    expect(await db.manager.count(Order)).toBe(before);

    // Préparée à Midoun, encaissée au comptoir de Houmt Souk
    const order = await entry.createWalkIn({ ...dto, cashShop: Shop.HOUMT_SOUK }, adminId);
    expect(order.shop).toBe(Shop.MIDOUN);
    expect((await db.getRepository(OrderPayment).findOneByOrFail({ orderId: order.id })).shop).toBe(Shop.HOUMT_SOUK);
    expect(order.status).toBe(OrderStatus.CONFIRMED);
    expect((await queries.findOne(order.id)).statusHistory).toEqual([
      { status: OrderStatus.CONFIRMED, changedAt: expect.any(String), by: expect.any(String) },
    ]);
    expect(Number(order.finalAmount)).toBe(25);
    expect(order.discountNotes).toBe('Cliente fidèle');
    expect(Number(order.paidAmount)).toBe(10);
    const payment = await db.manager.findOneByOrFail(OrderPayment, { orderId: order.id });
    expect(payment).toMatchObject({ paymentMethod: PaymentMethod.CARD, paymentStatus: PaymentStatus.PARTIAL });
    expect(Number(payment.amount)).toBe(10);
    expect(await db.manager.findOneByOrFail(Product, { id: product.id })).toMatchObject({ stockQuantity: 1 });

    await expect(entry.createWalkIn(dto, adminId)).rejects.toThrow('Stock insuffisant');
    expect(await db.manager.count(Order)).toBe(before + 1);
    expect(await db.manager.countBy(OrderPayment, { orderId: order.id })).toBe(1);
    expect(await db.manager.countBy(StockMovement, { productId: product.id })).toBe(1);
  });

  it('rend la vente et la réservation déjà enregistrées à un envoi répété, sans second stock ni encaissement', async () => {
    const { product } = await pendingSale(5);
    const adminId = randomUUID();
    const base = { customerName: 'Renvoi', customerPhone: '20000000', deliveryType: DeliveryType.MAGASIN, deliveryDate: '2026-12-15' };
    const sale = {
      ...base, clientRequestId: randomUUID(), orderSource: OrderSource.MAGASIN,
      items: [{
        productType: ProductType.CUSTOM, bouquetName: 'Composition', quantity: 1, unitPrice: 20,
        customComposition: [{ productId: product.id, productName: product.name, quantity: 1, unitPrice: 5 }],
      }],
      paymentAmount: 20, paymentStatus: PaymentStatus.PAID, paymentMethod: PaymentMethod.CASH,
    };
    // Deux envois en même temps, comme une reprise partie avant la réponse du premier
    const [first, second] = await Promise.all([entry.createWalkIn(sale, adminId), entry.createWalkIn(sale, adminId)]);
    expect(second.id).toBe(first.id);
    expect(await db.manager.countBy(OrderPayment, { orderId: first.id })).toBe(1);
    expect(await db.manager.countBy(StockMovement, { productId: product.id })).toBe(1);
    await expect(entry.createWalkIn({ ...sale, paymentAmount: 10, paymentStatus: PaymentStatus.PARTIAL }, adminId))
      .rejects.toThrow('autre contenu');

    const reservation = { ...base, clientRequestId: randomUUID(), orderSource: OrderSource.PHONE };
    const draft = await entry.createDraft(reservation, adminId);
    expect((await entry.createDraft(reservation, adminId)).id).toBe(draft.id);
    // Un identifiant ne passe pas d'une façon de saisir à l'autre
    await expect(entry.createDraft({ ...reservation, clientRequestId: sale.clientRequestId }, adminId))
      .rejects.toThrow('autre contenu');

    const found = await queries.findAllPaginated({ clientRequestId: sale.clientRequestId });
    expect(found.data.map((order) => order.id)).toEqual([first.id]);
    // La liste rend l'identifiant : l'admin s'y fie pour dire qu'il s'agit bien de sa saisie
    expect(found.data[0].clientRequestId).toBe(sale.clientRequestId);
    expect((await queries.findAllPaginated({ clientRequestId: randomUUID() })).data).toEqual([]);
  });

  it('attend la fin d’un envoi en cours avant de répondre qu’il n’existe pas', async () => {
    const clientRequestId = randomUUID();
    // Un autre envoi tient le verrou de cet identifiant, comme une vente en train de s'écrire
    const writing = db.createQueryRunner();
    await writing.startTransaction();
    await writing.query('SELECT pg_advisory_xact_lock(hashtextextended($1, 0))', [clientRequestId]);
    let answered = false;
    const lookup = queries.findAllPaginated({ clientRequestId }).then((page) => { answered = true; return page; });
    await new Promise((done) => setTimeout(done, 300));
    expect(answered).toBe(false);
    await writing.commitTransaction();
    await writing.release();
    expect((await lookup).data).toEqual([]);
  });

  it('prépare pour la personne qui reçoit un texte sans prix, ni nom de qui offre, ni note', async () => {
    const draft = await entry.createDraft({
      customerName: 'Nadia Trabelsi', customerPhone: '55123456', deliveryType: DeliveryType.LIVRAISON,
      deliveryZone: (await zone()).name, deliveryAddress: '1 rue des Roses', deliveryDate: '2027-01-02',
      orderSource: OrderSource.PHONE, notes: 'Cliente fidèle', isGift: true, cardAnonymous: true,
      recipientName: 'Salma', recipientPhone: '22987654',
    }, randomUUID());
    const { service } = messageJob();
    // Pas d'annonce avant la validation
    expect((await service.preview(draft.id)).recipient).toBeNull();
    await entry.confirmDraftWithItems(draft.id, {
      items: [{ productType: ProductType.CUSTOM, bouquetName: 'Composition', quantity: 1, unitPrice: 20, customComposition: [] }],
      paymentAmount: 0, paymentStatus: PaymentStatus.PENDING,
    });
    const { recipient } = await service.preview(draft.id);
    expect(recipient).toEqual({
      name: 'Salma', phone: '22987654',
      text: 'Bonjour Salma, Boura a des fleurs à vous remettre samedi 2 janvier. Serez-vous à l’adresse prévue ? Répondez à ce message pour nous le dire.',
    });
    await lifecycle.updateStatus(draft.id, { status: OrderStatus.CANCELLED, notes: 'Erreur de saisie' });
    expect((await service.preview(draft.id)).recipient).toBeNull();
  });

  it('rapproche la quantité et le journal des réapprovisionnements concurrents', async () => {
    const products = productsService();
    const admin = await db.manager.save(User, {
      email: 'stock@example.test', name: 'Gestion du stock', passwordHash: 'test',
    });
    const product = await products.create({
      name: 'Pivoine', price: 2.5, stockQuantity: 2, maxStock: 10,
      stockAlertThreshold: 4, isAvailable: true,
    });
    expect(product.maxStock).toBe(10);
    const result = await Promise.allSettled([
      products.updateStock(product.id, { quantity: 5, operation: 'ADD' }, admin.id),
      products.updateStock(product.id, { quantity: 5, operation: 'ADD' }, admin.id),
    ]);
    expect(result.filter(entry => entry.status === 'fulfilled')).toHaveLength(1);
    expect((await products.findOne(product.id)).stockQuantity).toBe(7);
    const movements = await products.findStockMovements(product.id);
    expect(movements).toHaveLength(2);
    expect(movements[0]).toMatchObject({ movementType: 'IN', previousQuantity: 2, newQuantity: 7, quantity: 5 });
  });

  it('rapproche le tableau de bord et le journal à minuit, heure de Tunis', async () => {
    const fixture = {
      customerName: 'Cliente de la caisse',
      customerEmail: '',
      deliveryZone: 'Houmt Souk',
      deliveryPrice: 0,
      customerPhone: '20000000',
      deliveryType: DeliveryType.LIVRAISON,
      deliveryDate: new Date('2026-12-18T00:00:00Z'),
      totalAmount: 100,
      finalAmount: 95,
    };
    // Ce test compte « les commandes du jour » : celles des autres tests, datées
    // du jour réel, fausseraient le résultat.
    await db.query(`TRUNCATE "${schema}".orders CASCADE`);
    const previousOrder = await db.manager.save(db.manager.create(Order, {
      ...fixture, status: OrderStatus.PENDING, createdAt: new Date('2026-12-17T22:40:00Z'),
    }));
    const todaysOrder = await db.manager.save(db.manager.create(Order, {
      ...fixture, status: OrderStatus.CONFIRMED, createdAt: new Date('2026-12-17T23:05:00Z'),
    }));
    const cancelled = await db.manager.save(db.manager.create(Order, {
      ...fixture, status: OrderStatus.CANCELLED, createdAt: new Date('2026-12-17T23:10:00Z'),
    }));
    await db.manager.save(OrderPayment, [
      { orderId: previousOrder.id, amount: 20, paidAt: new Date('2026-12-17T22:59:00Z') },
      { orderId: todaysOrder.id, amount: 30, discountAmount: 5, paidAt: new Date('2026-12-17T23:00:00Z') },
      { orderId: cancelled.id, amount: 70, paidAt: new Date('2026-12-17T23:15:00Z') },
      { orderId: todaysOrder.id, amount: 40, paidAt: new Date('2026-12-18T23:00:00Z') },
    ].map(receipt => ({
      ...receipt, paymentStatus: PaymentStatus.PARTIAL, paymentType: PaymentType.PAYMENT,
    })));

    const snapshot = await new DashboardService(db).getStats(new Date('2026-12-17T23:30:00Z'));
    const journal = await cashJournal().getDailyPayments('2026-12-18');
    expect(snapshot.today).toMatchObject({ date: '2026-12-18', count: 1, orderDelta: 0, revenue: 95 });
    expect(snapshot.toDeliverToday).toBe(1);
    // Le compteur ouvre une liste qui montre exactement ces commandes
    const remaining = await queries.findAllPaginated({ toDeliver: 'true', deliveryDateFrom: '2026-12-18', deliveryDateTo: '2026-12-18' });
    expect(remaining.data.map((order) => order.id)).toEqual([todaysOrder.id]);
    expect(snapshot.weeklySales).toHaveLength(7);
    expect(snapshot.weeklySales.at(-2)?.revenue).toBe(20);
    expect(journal.totalCollected).toBe(snapshot.today.revenue);
    // L'argent reçu pour la commande annulée depuis reste au journal
    expect(journal.orders.map((order) => order.id).sort()).toEqual([todaysOrder.id, cancelled.id].sort());
    const receipts = journal.orders.find((order) => order.id === todaysOrder.id)!.paymentHistory;
    expect(receipts.map((receipt) => receipt.amount)).toEqual([25]);
    expect(snapshot.recentOrders.find(order => order.id === todaysOrder.id)?.finalAmount).toBe(95);
  });

  it('conserve les alertes lues non expirées et compte les non lues par compte', async () => {
    const repository = db.getRepository(Notification);
    await repository.clear();
    const service = new NotificationsService(repository, new NotificationsGateway(
      new ConfigService(),
      {} as SessionsService,
    ), db);
    const adminId = randomUUID();
    const otherAdminId = randomUUID();
    const payload = { productId: randomUUID(), productName: 'Pivoine', currentStock: 2, threshold: 5 };
    const expired = await repository.save({
      type: NotificationType.LOW_STOCK, payload, expiresAt: new Date(Date.now() - 86_400_000),
    });
    const active = await repository.save({
      type: NotificationType.LOW_STOCK, payload, expiresAt: new Date(Date.now() + 86_400_000),
    });
    await service.markAsRead(active.id, adminId);
    const inbox = await service.inbox(adminId);
    expect(inbox).toContainEqual(expect.objectContaining({ id: active.id, isRead: true }));
    expect(inbox).not.toContainEqual(expect.objectContaining({ id: expired.id }));
    expect(await service.countUnread(adminId)).toBe(0);
    expect(await service.countUnread(otherAdminId)).toBe(1);
  });

  // Un client différent à chaque commande : un même client n'en garde que trois en attente
  let buyers = 0;
  const webOrder = (product: Product, customerName: string) => ({
    customerName, customerEmail: `client${++buyers}@example.test`, customerPhone: `+2162${String(buyers).padStart(7, '0')}`,
    deliveryType: DeliveryType.MAGASIN, shop: Shop.MIDOUN, clientRequestId: randomUUID(), ...booking(),
    items: [{
      productType: ProductType.CUSTOM, bouquetName: 'Composition', quantity: 1, unitPrice: product.price,
      customComposition: [{ productId: product.id, productName: product.name, quantity: 1, unitPrice: product.price }],
    }],
  });

  describe('Commandes en attente d’un même client', () => {
    const from = (product: Product, email: string, phone: string) => ({
      ...webOrder(product, 'Client assidu'), customerEmail: email, customerPhone: phone,
    });

    it('refuse la quatrième, par e-mail comme par téléphone, sauf renvoi d’une commande enregistrée', async () => {
      const { product } = await pendingSale(20);
      const first = from(product, 'limite@example.test', '+21622000001');
      const kept = await entry.create(first);
      await entry.create({ ...first, clientRequestId: randomUUID() });
      await entry.create({ ...first, clientRequestId: randomUUID() });

      await expect(entry.create({ ...first, clientRequestId: randomUUID(), customerPhone: '+21622000002' }))
        .rejects.toMatchObject({ response: { code: 'TOO_MANY_PENDING' } });
      await expect(entry.create({ ...first, clientRequestId: randomUUID(), customerEmail: 'autre-limite@example.test' }))
        .rejects.toMatchObject({ response: { code: 'TOO_MANY_PENDING' } });
      await expect(entry.create(first)).resolves.toMatchObject({ id: kept.id });

      // Une commande traitée libère une place
      await lifecycle.updateStatus(kept.id, { status: OrderStatus.CONFIRMED });
      await expect(entry.create({ ...first, clientRequestId: randomUUID() })).resolves.toBeDefined();
    });

    it('tient la limite quand les envois arrivent ensemble', async () => {
      const { product } = await pendingSale(20);
      const order = from(product, 'rafale@example.test', '+21622000003');
      const results = await Promise.allSettled(
        Array.from({ length: 5 }, () => entry.create({ ...order, clientRequestId: randomUUID() })),
      );
      expect(results.filter((result) => result.status === 'fulfilled')).toHaveLength(3);
    });

    it('ne compte pas une commande dont la date est passée', async () => {
      const { product } = await pendingSale(20);
      const order = from(product, 'ancien@example.test', '+21622000004');
      for (let i = 0; i < 3; i++) await entry.create({ ...order, clientRequestId: randomUUID() });
      await db.query(`UPDATE orders SET delivery_date = $1 WHERE customer_email = $2`, [addDays(shopDay(), -1), order.customerEmail]);

      await expect(entry.create({ ...order, clientRequestId: randomUUID() })).resolves.toBeDefined();
    });
  });

  describe('Rupture des bouquets et stock', () => {
    const bouquetOf = async (...products: Product[]) => {
      const category = await db.manager.save(db.manager.create(Category, { name: `Stock ${randomUUID()}` }));
      const bouquet = await db.manager.save(db.manager.create(Bouquet, {
        name: `Bouquet ${randomUUID()}`, description: 'Composition de test', categoryId: category.id,
        status: BouquetStatus.OUT_OF_STOCK,
      }));
      await db.manager.insert(BouquetComposition, products.map(({ id }) => ({ bouquetId: bouquet.id, productId: id, quantity: 1 })));
      return bouquet;
    };
    const empty = () => db.manager.save(Product, {
      name: `Tige ${randomUUID()}`, description: '', price: 1, stockQuantity: 0, stockAlertThreshold: 0,
    });
    const statusOf = async ({ id }: Bouquet) => (await db.manager.findOneByOrFail(Bouquet, { id })).status;
    const stockAuthor = () => db.manager.save(User, {
      email: `stock-${randomUUID()}@example.test`, name: 'Stock', passwordHash: 'test',
    });

    it('remet en vente quand les deux produits manquants sont réassortis en même temps', async () => {
      const [first, second] = [await empty(), await empty()];
      const bouquet = await bouquetOf(first, second);
      const { id: author } = await stockAuthor();
      const stock = new StockService(db);
      const restock = { quantity: 5, operation: 'ADD' as const };
      let other: Promise<unknown> = Promise.resolve();

      // Le premier réassort reste ouvert pendant que le second arrive
      await db.transaction(async (manager) => {
        await stock.adjust(manager, first.id, restock, author);
        await stock.syncBouquets(manager, first.id);
        other = productsService().updateStock(second.id, restock, author);
        await new Promise((resolve) => setTimeout(resolve, 300));
      });
      await other;

      expect(await statusOf(bouquet)).toBe(BouquetStatus.AVAILABLE);
    });

    it('n’enregistre pas le stock quand le statut ne peut pas suivre', async () => {
      const product = await empty();
      await bouquetOf(product);
      const stock = new StockService(db);
      jest.spyOn(stock, 'syncBouquets').mockRejectedValue(new Error('panne'));
      const service = new ProductsService(db.getRepository(Product), db.getRepository(StockMovement), db, stock);

      await expect(service.updateStock(product.id, { quantity: 5, operation: 'ADD' }, (await stockAuthor()).id))
        .rejects.toThrow('panne');

      expect((await db.manager.findOneByOrFail(Product, { id: product.id })).stockQuantity).toBe(0);
    });

    it('refuse un stock négatif écrit directement en base', async () => {
      const product = await empty();
      await expect(db.manager.update(Product, product.id, { stockQuantity: -1 }))
        .rejects.toMatchObject({ driverError: { constraint: 'CHK_products_positive' } });
    });
  });

  // Le travail mis en file, exécuté comme le ferait la file
  const confirmationJob = () => {
    const sendOrderConfirmation = jest.fn().mockResolvedValue(undefined);
    const registry = new JobRegistry();
    new OrderConfirmationJob(
      db.getRepository(Order), { sendOrderConfirmation } as unknown as EmailService,
      new ConfigService({ FRONTEND_CLIENT_URL: 'https://boura.tn' }), registry,
      { get: () => Promise.resolve(SHOP_INFO_DEFAULTS) } as unknown as ShopInfoService,
    ).onModuleInit();
    const send = (job: Job) => registry.get(JobType.ORDER_CONFIRMATION)!.run(
      job.payload as never, { id: job.id, queuedAt: job.createdAt },
    );
    return { sendOrderConfirmation, send };
  };
  const queuedFor = (order: Order) =>
    db.manager.findOneByOrFail(Job, { dedupeKey: `order-confirmation:${order.id}` });

  it('n’annonce pas la confirmation d’une commande annulée avant l’envoi', async () => {
    const { product } = await pendingSale(5);
    const order = await entry.create(webOrder(product, 'Annulée'));
    await lifecycle.updateStatus(order.id, { status: OrderStatus.CONFIRMED });
    await lifecycle.updateStatus(order.id, { status: OrderStatus.CANCELLED });

    const { sendOrderConfirmation, send } = confirmationJob();
    await send(await queuedFor(order));

    expect(sendOrderConfirmation).not.toHaveBeenCalled();
  });

  it('confirme une commande attendant son paiement quand la remise la solde', async () => {
    const { order } = await pendingSale(5);
    await db.manager.update(Order, order.id, { status: OrderStatus.AWAITING_PAYMENT, paidAmount: 8 });

    await lifecycle.applyDiscount(order.id, { discountAmount: 1 });
    expect(await db.manager.findOneByOrFail(Order, { id: order.id })).toMatchObject({ status: OrderStatus.AWAITING_PAYMENT });

    await lifecycle.applyDiscount(order.id, { discountAmount: 2 });
    expect(await db.manager.findOneByOrFail(Order, { id: order.id })).toMatchObject({
      status: OrderStatus.CONFIRMED, paymentStatus: PaymentStatus.PAID,
    });
  });

  it('montre la remise accordée avant l’envoi', async () => {
    const { product } = await pendingSale(5);
    const order = await entry.create(webOrder(product, 'Remisée'));
    await lifecycle.applyDiscount(order.id, { discountAmount: 1 });
    await lifecycle.updateStatus(order.id, { status: OrderStatus.CONFIRMED });

    const { sendOrderConfirmation, send } = confirmationJob();
    await send(await queuedFor(order));

    expect(sendOrderConfirmation).toHaveBeenCalledWith(
      expect.objectContaining({
        amounts: expect.objectContaining({ subtotal: product.price, discount: 1, total: product.price - 1 }),
      }),
      expect.any(String),
    );
  });

  // Les messages d'étape : la file, puis le texte réellement composé
  const messageJob = (details = { beneficiary: 'Boura', rib: '00 111' }) => {
    const sendOrderMessage = jest.fn().mockResolvedValue(undefined);
    const sendOrderReceived = jest.fn().mockResolvedValue(undefined);
    const service = new OrderMessageJob(
      new JobRegistry(), db, { sendOrderMessage, sendOrderReceived } as unknown as EmailService,
      { get: () => Promise.resolve(details) } as unknown as PaymentDetailsService,
      new ConfigService({ FRONTEND_CLIENT_URL: 'https://boura.tn' }),
      new ShopInfoService(db.getRepository(Setting)),
    );
    /** Exécute le dernier message de ce genre et rend ce qui serait parti. */
    const sent = async (order: Order, kind: string) => {
      const jobs = await db.manager.find(Job, { where: { type: JobType.ORDER_MESSAGE }, order: { createdAt: 'ASC' } });
      const found = jobs.filter((job) => job.payload.orderId === order.id && job.payload.kind === kind);
      sendOrderMessage.mockClear();
      sendOrderReceived.mockClear();
      await service.run(found.at(-1)!.payload as never, { id: found.at(-1)!.id, queuedAt: found.at(-1)!.createdAt });
      const [received] = (sendOrderReceived.mock.calls[0] ?? []) as OrderReceivedPayload[];
      if (received) return orderReceivedText(received);
      return (sendOrderMessage.mock.calls[0]?.[0] as { lines: string[] } | undefined)?.lines.join(' ');
    };
    return { service, sent };
  };

  it('dit « reçue » à la commande, et ne le redit pas une fois la commande validée', async () => {
    const { product } = await pendingSale(5);
    const order = await entry.create(webOrder(product, 'Reçue'));
    const { sent } = messageJob();
    expect(await sent(order, 'RECEIVED')).toContain('Nous avons bien reçu votre commande');
    await lifecycle.updateStatus(order.id, { status: OrderStatus.CONFIRMED });
    expect(await sent(order, 'RECEIVED')).toBeUndefined();
  });

  it('annule en disant le motif et l’argent, sans la note interne de stock', async () => {
    const { product } = await pendingSale(5);
    const order = await entry.create(webOrder(product, 'Motif'));
    await db.manager.update(Order, order.id, { paidAmount: product.price });
    await lifecycle.updateStatus(order.id, {
      status: OrderStatus.CANCELLED, refundChoice: 'LATER', refundReason: 'Événement annulé.',
    });
    const text = await messageJob().sent(order, 'CANCELLED');
    expect(text).toContain('Motif : Événement annulé.');
    expect(text).toContain('vous seront rendus');
    expect(text).not.toContain('stock');
  });

  it('annonce un remboursement, sauf si l’écriture a été annulée entre-temps', async () => {
    const { product } = await pendingSale(5);
    const order = await entry.create(webOrder(product, 'Rendu'));
    await db.manager.update(Order, order.id, { paidAmount: product.price });
    await lifecycle.updateStatus(order.id, { status: OrderStatus.CANCELLED, refundChoice: 'LATER', refundReason: 'Rupture' });
    const payments = paymentsService();
    const refund = await payments.refund(order.id, { amount: product.price, reason: 'Rupture', requestId: randomUUID() }, randomUUID());
    const { sent } = messageJob();
    expect(await sent(order, 'REFUNDED')).toContain('Nous vous avons rendu');
    await payments.voidRefund(order.id, refund.id, 'Erreur de saisie', randomUUID());
    expect(await sent(order, 'REFUNDED')).toBeUndefined();
  });

  it('annonce le nouveau créneau, et tait un créneau déjà remplacé', async () => {
    const { product } = await pendingSale(5);
    const order = await entry.create(webOrder(product, 'Déplacée'));
    const move = async (inDays: number) => {
      const { deliveryDate, slotId } = booking(inDays);
      await lifecycle.reschedule(order.id, { deliveryDate, slotId });
    };
    await move(3);
    const { sent } = messageJob();
    expect(await sent(order, 'MOVED')).toContain('est déplacée');
    const first = await db.manager.findOneByOrFail(Job, { type: JobType.ORDER_MESSAGE, dedupeKey: Like(`order-message:MOVED:${order.id}:%`) });
    await move(4);
    const lines = jest.fn();
    const registry = new JobRegistry();
    const service = new OrderMessageJob(
      registry, db, { sendOrderMessage: lines } as unknown as EmailService,
      {} as PaymentDetailsService, new ConfigService({ FRONTEND_CLIENT_URL: 'https://boura.tn' }),
      {} as ShopInfoService,
    );
    await service.run(first.payload as never, { id: first.id, queuedAt: first.createdAt });
    expect(lines).not.toHaveBeenCalled();
  });

  it('efface aussi de l’historique le motif d’une annulation, 90 jours après', async () => {
    const { product } = await pendingSale(5);
    const order = await entry.create(webOrder(product, 'Motif'));
    await lifecycle.updateStatus(order.id, { status: OrderStatus.CANCELLED, notes: 'Appel de Mme Trabelsi' });
    const retention = new OrderRetentionService(db);
    const history = async () => JSON.stringify((await db.manager.findOneOrFail(Order, {
      where: { id: order.id }, select: { id: true, statusHistory: true },
    })).statusHistory);
    await retention.eraseRecipients();
    expect(await history()).toContain('Trabelsi');
    await db.manager.update(Order, order.id, { closedAt: new Date(Date.now() - 91 * 86_400_000) });
    await retention.eraseRecipients();
    expect(await history()).not.toContain('Trabelsi');
    expect(await history()).toContain('CANCELLED');
  });

  it('n’annonce pas les seuls frais de livraison comme le prix d’une réservation', async () => {
    const { product } = await pendingSale(5);
    const order = await entry.create(webOrder(product, 'Réservée'));
    // Une réservation n'a pas encore d'article
    await db.manager.delete(OrderItem, { orderId: order.id });
    await db.manager.update(Order, order.id, { totalAmount: 8, finalAmount: 8, deliveryPrice: 8 });
    expect(await messageJob().sent(order, 'RECEIVED')).not.toContain('TOTAL');
  });

  it('dit que le reste d’un remboursement partiel est gardé', async () => {
    const { product } = await pendingSale(5);
    const order = await entry.create(webOrder(product, 'Partiel'));
    await db.manager.update(Order, order.id, { paidAmount: product.price, refundedAmount: 1 });
    await lifecycle.updateStatus(order.id, { status: OrderStatus.CANCELLED, refundChoice: 'NONE', refundReason: 'Rupture' });
    const text = await messageJob().sent(order, 'CANCELLED');
    expect(text).toContain('1,000 TND vous ont été rendus');
    expect(text).toContain('restants ne sont pas remboursés');
  });

  it('prévient quand seule la fin du créneau change', async () => {
    const { product } = await pendingSale(5);
    const order = await entry.create(webOrder(product, 'Raccourcie'));
    const { deliveryDate } = booking();
    const shorter = await db.manager.save(DeliverySlot, {
      weekday: weekdayOf(deliveryDate), startTime: '09:00', endTime: '10:00', capacity: 1000,
    });
    try {
      await lifecycle.reschedule(order.id, { deliveryDate, slotId: shorter.id });
      expect(await messageJob().sent(order, 'MOVED')).toContain('entre 9 h et 10 h');
    } finally {
      await db.manager.update(DeliverySlot, shorter.id, { isActive: false });
    }
  });

  it('garde le message du nouveau créneau quand une livraison change ensuite d’atelier', async () => {
    const { product } = await pendingSale(5);
    const order = await entry.create(webOrder(product, 'Atelier'));
    await db.manager.update(Order, order.id, { deliveryType: DeliveryType.LIVRAISON });
    const { deliveryDate, slotId } = booking(3);
    await lifecycle.reschedule(order.id, { deliveryDate, slotId });
    await db.manager.update(Order, order.id, { shop: Shop.HOUMT_SOUK });
    expect(await messageJob().sent(order, 'MOVED')).toContain('est déplacée');
  });

  it('ferme le lien de suivi 90 jours après la remise, sauf remboursement dû', async () => {
    const { product } = await pendingSale(5);
    const order = await entry.create(webOrder(product, 'Ancienne'));
    const open = async () => [
      await queries.findByOrderNumberWithToken(order.orderNumber, order.verificationToken),
      await queries.checkByNumberAndEmail(order.orderNumber, order.customerEmail),
    ].map(Boolean);
    const closed = (days: number, refundPending = false) => db.manager.update(Order, order.id, {
      status: OrderStatus.DELIVERED, closedAt: new Date(Date.now() - days * 86_400_000), refundPending,
    });
    await closed(89);
    expect(await open()).toEqual([true, true]);
    await closed(91);
    expect(await open()).toEqual([false, false]);
    await closed(91, true);
    expect(await open()).toEqual([true, true]);
  });

  it('prépare pour WhatsApp un texte sans référence de mandat, bloqué si le bénéficiaire manque', async () => {
    const { product } = await pendingSale(5);
    const order = await entry.create(webOrder(product, 'Mandat'));
    await db.manager.update(Order, order.id, {
      status: OrderStatus.AWAITING_PAYMENT, paymentChoice: PaymentChoice.MONEY_TRANSFER,
      paymentDueAt: new Date(Date.now() + 86_400_000),
    });
    await db.manager.save(MoneyTransfer, db.manager.create(MoneyTransfer, {
      orderId: order.id, reference: '8842019375', service: TransferService.WESTERN_UNION,
      senderName: 'Paul', country: 'France', status: TransferStatus.DECLARED,
    }));

    const ready = await messageJob().service.preview(order.id);
    expect(ready.messages.map((message) => message.kind)).toEqual(['RECEIVED', 'REMINDER', 'MOVED']);
    expect(ready.messages[0].text).toContain('Bénéficiaire : Boura');
    expect(JSON.stringify(ready)).not.toContain('8842019375');

    const empty = await messageJob({ beneficiary: '', rib: '' }).service.preview(order.id);
    expect(empty.messages[0]).toMatchObject({ text: '', blocked: expect.stringContaining('bénéficiaire') });
  });

  it('ne laisse ni travail ni alerte quand la commande échoue à la toute fin', async () => {
    const { product } = await pendingSale(5);
    // Refus au moment du COMMIT, après tout le reste de la transaction
    await db.query(`CREATE FUNCTION reject_order() RETURNS trigger LANGUAGE plpgsql
      AS $$ BEGIN IF NEW.customer_name = 'Refusée' THEN RAISE EXCEPTION 'refus tardif'; END IF; RETURN NEW; END $$`);
    await db.query(`CREATE CONSTRAINT TRIGGER reject_order AFTER INSERT ON orders
      DEFERRABLE INITIALLY DEFERRED FOR EACH ROW EXECUTE FUNCTION reject_order()`);
    const before = { jobs: await db.manager.count(Job), alerts: await db.manager.count(Notification) };
    broadcastToAdmins.mockClear();

    try {
      await expect(entry.create(webOrder(product, 'Refusée'))).rejects.toThrow('refus tardif');
    } finally {
      await db.query('DROP TRIGGER reject_order ON orders');
      await db.query('DROP FUNCTION reject_order()');
    }

    expect(await db.manager.count(Job)).toBe(before.jobs);
    expect(await db.manager.count(Notification)).toBe(before.alerts);
    expect(broadcastToAdmins).not.toHaveBeenCalled();
  });

  it('met la confirmation en file avec la commande, puis la compose à l’envoi', async () => {
    const { product } = await pendingSale(5);
    const order = await entry.create(webOrder(product, 'Cliente'));
    // Rien ne dit « confirmée » avant la validation de la boutique
    expect(await db.manager.countBy(Job, { dedupeKey: `order-confirmation:${order.id}` })).toBe(0);
    expect(broadcastToAdmins).toHaveBeenLastCalledWith(
      'notification:new', expect.objectContaining({ type: NotificationType.NEW_ORDER }),
    );
    await lifecycle.updateStatus(order.id, { status: OrderStatus.CONFIRMED });
    const job = await queuedFor(order);
    expect(job).toMatchObject({ type: JobType.ORDER_CONFIRMATION, payload: { orderId: order.id }, status: 'PENDING' });

    const { sendOrderConfirmation, send } = confirmationJob();
    await send(job);

    expect(sendOrderConfirmation).toHaveBeenCalledWith(
      expect.objectContaining({
        orderNumber: order.orderNumber,
        amounts: expect.objectContaining({ total: product.price, discount: 0 }),
        items: [expect.objectContaining({ name: 'Composition', subtotal: product.price })],
        secureUrl: `https://boura.tn/order-confirmation/${order.orderNumber}#token=${order.verificationToken}`,
      }),
      job.id,
    );
  });

  it('retrouve un envoi en ligne par son identifiant et son e-mail, sans rien créer', async () => {
    const clientRequestId = randomUUID();
    const { product } = await pendingSale(5);
    const dto = {
      customerName: 'Réponse Perdue', customerEmail: 'perdue@example.test', customerPhone: '+21622000077',
      deliveryType: DeliveryType.MAGASIN, shop: Shop.MIDOUN, clientRequestId, ...booking(),
      items: [{
        productType: ProductType.CUSTOM, bouquetName: 'Composition', quantity: 1, unitPrice: Number(product.price),
        customComposition: [{ productId: product.id, productName: product.name, quantity: 1, unitPrice: Number(product.price) }],
      }],
    };
    await expect(queries.findSubmitted(clientRequestId, dto.customerEmail)).resolves.toEqual({ order: null });

    const created = await entry.create(dto);
    const found = await queries.findSubmitted(clientRequestId, ' Perdue@Example.test ');
    expect(found.order).toMatchObject({ orderNumber: created.orderNumber, verificationToken: created.verificationToken });
    await expect(queries.findSubmitted(clientRequestId, 'autre@example.test')).resolves.toEqual({ order: null });
    await expect(queries.findSubmitted(randomUUID(), dto.customerEmail)).resolves.toEqual({ order: null });
    expect(await db.manager.countBy(Order, { customerEmail: dto.customerEmail })).toBe(1);
  });

  it('refuse un ancien prix avant la création de la commande', async () => {
    const { product } = await pendingSale(5);
    const before = await db.manager.count(Order);
    await expect(entry.create({
      customerName: 'Client', customerEmail: 'ancien-prix@example.test', customerPhone: '21999001',
      deliveryType: DeliveryType.MAGASIN, shop: Shop.MIDOUN, clientRequestId: randomUUID(), ...booking(),
      items: [{
        productType: ProductType.CUSTOM, bouquetName: 'Composition', quantity: 1, unitPrice: 4,
        customComposition: [{ productId: product.id, productName: product.name, quantity: 1, unitPrice: 4 }],
      }],
    })).rejects.toThrow('Le prix a changé');
    expect(await db.manager.count(Order)).toBe(before);
  });

  it('refuse un total que le client n’a pas vu, avec un code', async () => {
    const { product } = await pendingSale(5);
    const dto = webOrder(product, 'Total');
    const before = await db.manager.count(Order);

    await expect(entry.create({ ...dto, expectedTotal: 1 }))
      .rejects.toMatchObject({ response: { code: 'PRICE_CHANGED' } });
    expect(await db.manager.count(Order)).toBe(before);
    // Le même identifiant sert au renvoi : le refus n'a rien enregistré
    const order = await entry.create({ ...dto, expectedTotal: product.price });
    expect(order.shop).toBe(Shop.MIDOUN);
  });

  it('dit au site quoi refaire quand le créneau ou la zone a disparu', async () => {
    const { product } = await pendingSale(5);
    const dto = webOrder(product, 'Disparu');

    await expect(entry.create({ ...dto, slotId: randomUUID() }))
      .rejects.toMatchObject({ response: { code: 'SLOT_UNAVAILABLE' } });
    await expect(entry.create({
      ...dto, deliveryType: DeliveryType.LIVRAISON, shop: undefined,
      deliveryAddress: '12 rue des Jasmins', deliveryZone: 'Zone retirée',
    })).rejects.toMatchObject({ response: { code: 'ZONE_UNAVAILABLE' } });
  });

  it('deux confirmations concurrentes ne débitent le stock qu’une fois', async () => {
    const { order, product } = await pendingSale(5);
    const confirm = () => lifecycle.updateStatus(order.id, {
      status: OrderStatus.CONFIRMED,
      notes: '  Confirmation par téléphone  ',
    });
    const outcomes = await Promise.allSettled([confirm(), confirm()]);
    expect(outcomes.filter(result => result.status === 'fulfilled')).toHaveLength(1);
    expect((await queries.findOne(order.id)).statusHistory).toEqual([
      {
        status: OrderStatus.CONFIRMED,
        changedAt: expect.any(String),
        note: 'Confirmation par téléphone',
      },
    ]);
    await lifecycle.updateStatus(order.id, { status: OrderStatus.PREPARING, notes: '  ' });
    expect((await queries.findOne(order.id)).statusHistory).toEqual([
      expect.objectContaining({ status: OrderStatus.CONFIRMED, note: 'Confirmation par téléphone' }),
      { status: OrderStatus.PREPARING, changedAt: expect.any(String) },
    ]);
    await expect(lifecycle.updateStatus(order.id, { status: OrderStatus.PREPARING })).rejects.toThrow('non autorisée');
    const byToken = await queries.findByOrderNumberWithToken(order.orderNumber, order.verificationToken);
    const byEmail = await queries.checkByNumberAndEmail(order.orderNumber, order.customerEmail);
    expect(byToken).not.toBeNull();
    expect(byEmail).toEqual({ orderNumber: order.orderNumber, status: OrderStatus.PREPARING, deliveryDate: expect.stringMatching(/^\d{4}-\d{2}-\d{2}$/) as string });
    expect(byToken).not.toHaveProperty('statusHistory');
    expect(await db.manager.findOneByOrFail(Product, { id: product.id })).toMatchObject({ stockQuantity: 3 });
    expect(await db.manager.countBy(StockMovement, { productId: product.id })).toBe(1);
  });

  it('une pénurie conserve le statut, le stock et le journal', async () => {
    const { order, product } = await pendingSale(1);
    // Confirmer ne sort rien ; c'est l'atelier qui manque de fleurs
    await lifecycle.updateStatus(order.id, { status: OrderStatus.CONFIRMED });
    await expect(lifecycle.updateStatus(order.id, { status: OrderStatus.PREPARING })).rejects.toThrow('Stock insuffisant');
    expect(await db.manager.findOneByOrFail(Order, { id: order.id })).toMatchObject({ status: OrderStatus.CONFIRMED });
    expect(await db.manager.findOneByOrFail(Product, { id: product.id })).toMatchObject({ stockQuantity: 1 });
    expect(await db.manager.countBy(StockMovement, { productId: product.id })).toBe(0);
  });

  it('journalise le stock initial et chaque ajustement, avec son auteur', async () => {
    const products = productsService();
    const admin = await db.manager.save(User, {
      email: `journal-${randomUUID()}@example.test`, name: 'Gestion', passwordHash: 'test',
    });
    const product = await products.create({
      name: 'Oeillet', price: 1, stockQuantity: 5, maxStock: 20, isAvailable: true,
    });
    await products.updateStock(product.id, { quantity: 8, operation: 'SET', reason: 'Inventaire' }, admin.id);
    await products.updateStock(product.id, { quantity: 2, operation: 'SUBTRACT' }, admin.id);
    // Quantité inchangée : rien à journaliser
    await products.updateStock(product.id, { quantity: 6, operation: 'SET' }, admin.id);

    const movements = await db.manager.find(StockMovement, {
      where: { productId: product.id }, order: { createdAt: 'ASC' },
    });
    expect(movements.map((m) => [m.movementType, m.quantity, m.previousQuantity, m.newQuantity, m.reason ?? null, m.createdById ?? null]))
      .toEqual([
        ['IN', 5, 0, 5, 'Stock initial à la création', null],
        ['ADJUSTMENT', 3, 5, 8, 'Inventaire', admin.id],
        ['OUT', 2, 8, 6, null, admin.id],
      ]);
  });

  it('alerte quand une confirmation laisse un produit sous son seuil', async () => {
    const { order, product } = await pendingSale(5);
    await db.manager.update(Product, product.id, { stockAlertThreshold: 3 });
    await lifecycle.updateStatus(order.id, { status: OrderStatus.CONFIRMED });
    expect((await db.manager.findOneByOrFail(Product, { id: product.id })).stockQuantity).toBe(5);
    await lifecycle.updateStatus(order.id, { status: OrderStatus.PREPARING });
    const alerts = await db.manager.findBy(Notification, { type: NotificationType.LOW_STOCK });
    expect(alerts.map((alert) => alert.payload)).toContainEqual(
      { productId: product.id, productName: 'Rose', currentStock: 3, threshold: 3 },
    );
  });

  it('un paiement avec remise garde les frais de livraison d’une commande en ligne', async () => {
    const order = await db.manager.save(db.manager.create(Order, {
      customerName: 'Livrée', customerEmail: 'livree@example.test', customerPhone: '20000000',
      deliveryDate: new Date(), deliveryType: DeliveryType.LIVRAISON,
      deliveryZone: 'Midoun', deliveryPrice: 7, totalAmount: 37, finalAmount: 37,
    }));
    await paymentsService().recordPayment(order.id, {
      amount: 20, discountAmount: 3, paymentMethod: PaymentMethod.CASH, paymentStatus: PaymentStatus.PARTIAL,
    });
    expect(await db.manager.findOneByOrFail(Order, { id: order.id })).toMatchObject({
      paidAmount: 17, finalAmount: 34, paymentStatus: PaymentStatus.PARTIAL,
    });
  });

  it('une vente ou une confirmation sans encaissement ne crée aucun reçu', async () => {
    const { product } = await pendingSale(5);
    const sale = await entry.createWalkIn({
      customerName: 'Sans argent', customerPhone: '20000000', deliveryType: DeliveryType.MAGASIN,
      deliveryDate: '2026-12-15', orderSource: OrderSource.MAGASIN,
      items: [{ productType: ProductType.CUSTOM, bouquetName: 'Composition', quantity: 1, unitPrice: 9,
        customComposition: [{ productId: product.id, productName: product.name, quantity: 1, unitPrice: 5 }] }],
      paymentAmount: 0, paymentStatus: PaymentStatus.PENDING,
    }, randomUUID());
    expect(sale).toMatchObject({ paidAmount: 0, depositAmount: 0, paymentStatus: PaymentStatus.PENDING });
    expect(await db.manager.countBy(OrderPayment, { orderId: sale.id })).toBe(0);

    // Un acompte déjà versé reste compté quand la confirmation n'encaisse rien de plus
    const draft = await entry.createDraft({
      customerName: 'Acompte', customerPhone: '20000000', deliveryDate: '2026-12-15',
      deliveryType: DeliveryType.MAGASIN, orderSource: OrderSource.PHONE,
    }, randomUUID());
    await paymentsService().recordDeposit(draft.id, { amount: 4 });
    const confirmed = await entry.confirmDraftWithItems(draft.id, {
      items: [{ productType: ProductType.CUSTOM, bouquetName: 'Composition', quantity: 1, unitPrice: 9,
        customComposition: [{ productId: product.id, productName: product.name, quantity: 1, unitPrice: 5 }] }],
      discountAmount: 1, discountNotes: 'Geste commercial',
      paymentAmount: 0, paymentStatus: PaymentStatus.PENDING,
    });
    expect(confirmed).toMatchObject({ paidAmount: 4, depositAmount: 4, paymentStatus: PaymentStatus.PARTIAL });
    expect(confirmed).toMatchObject({ finalAmount: 8, discountNotes: 'Geste commercial' });
    expect(await db.manager.countBy(OrderPayment, { orderId: draft.id })).toBe(1);
  });

  it('un motif de remise vidé à la confirmation ne reste pas sur la commande', async () => {
    const { product } = await pendingSale(5);
    const draft = await entry.createDraft({
      customerName: 'Motif', customerPhone: '20000000', deliveryDate: '2026-12-15',
      deliveryType: DeliveryType.MAGASIN, orderSource: OrderSource.PHONE,
    }, randomUUID());
    await db.manager.update(Order, draft.id, { discountNotes: 'Ancien motif' });
    const confirmed = await entry.confirmDraftWithItems(draft.id, {
      items: [{ productType: ProductType.CUSTOM, bouquetName: 'Composition', quantity: 1, unitPrice: 9,
        customComposition: [{ productId: product.id, productName: product.name, quantity: 1, unitPrice: 5 }] }],
      discountAmount: 1, discountNotes: '',
      paymentAmount: 0, paymentStatus: PaymentStatus.PENDING,
    });
    expect(confirmed).toMatchObject({ finalAmount: 8, discountNotes: '' });
  });

  const zone = async () => db.manager.save(DeliveryZone, { name: `Zone ${randomUUID()}`, price: 7.5 });

  it('ajoute les frais de la zone à la commande en ligne, à la réservation et à la vente', async () => {
    const { name } = await zone();
    const { product } = await pendingSale(5);
    const delivery = { deliveryType: DeliveryType.LIVRAISON, deliveryZone: name, deliveryAddress: '1 rue des Roses' };
    const web = await entry.create({
      ...webOrder(product, 'Livrée'), ...delivery });
    expect(web).toMatchObject({ deliveryPrice: 7.5, totalAmount: 12.5, finalAmount: 12.5 });

    const base = { customerName: 'Cliente', customerPhone: '20000000', deliveryDate: '2026-12-15', ...delivery };
    const draft = await entry.createDraft({ ...base, orderSource: OrderSource.PHONE }, randomUUID());
    expect(draft).toMatchObject({ deliveryPrice: 7.5, totalAmount: 7.5, finalAmount: 7.5 });

    const sale = await entry.createWalkIn({
      ...base, orderSource: OrderSource.MAGASIN, items: webOrder(product, 'x').items,
      paymentAmount: 0, paymentStatus: PaymentStatus.PENDING,
    }, randomUUID());
    expect(sale).toMatchObject({ deliveryPrice: 7.5, totalAmount: 12.5, finalAmount: 12.5 });
  });

  it('garde au catalogue un bouquet composé à la vente ou à la confirmation', async () => {
    const { product } = await pendingSale(20);
    const category = await db.manager.save(db.manager.create(Category, { name: `Gardés ${randomUUID()}` }));
    const item = (name: string) => ({
      productType: ProductType.CUSTOM, bouquetName: 'Sur mesure', quantity: 2, unitPrice: 14,
      customComposition: [{ productId: product.id, productName: product.name, quantity: 3, unitPrice: 5 }],
      saveBouquet: { name, categoryId: category.id },
    });
    const sale = await entry.createWalkIn({
      customerName: 'Comptoir', customerPhone: '20000000', deliveryType: DeliveryType.MAGASIN,
      deliveryDate: '2026-12-15', orderSource: OrderSource.MAGASIN, items: [item('Gardé à la vente')],
      paymentAmount: 0, paymentStatus: PaymentStatus.PENDING,
    }, randomUUID());
    const draft = await entry.createDraft({
      customerName: 'Réservation', customerPhone: '20000000', deliveryDate: '2026-12-15',
      deliveryType: DeliveryType.MAGASIN, orderSource: OrderSource.PHONE,
    }, randomUUID());
    const confirmed = await entry.confirmDraftWithItems(draft.id, {
      items: [item('Gardé à la confirmation')], paymentAmount: 0, paymentStatus: PaymentStatus.PENDING,
    });

    for (const [order, name] of [[sale, 'Gardé à la vente'], [confirmed, 'Gardé à la confirmation']] as const) {
      const bouquet = await db.manager.findOneOrFail(Bouquet, { where: { name }, relations: ['compositions'] });
      // Sans prix saisi, celui des tiges
      expect(bouquet).toMatchObject({ price: 15, categoryId: category.id });
      expect(bouquet.compositions).toMatchObject([{ productId: product.id, quantity: 3 }]);
      expect(order.items).toMatchObject([
        { productType: ProductType.BOUQUET, bouquetId: bouquet.id, bouquetName: name, customComposition: null, subtotal: 28 },
      ]);
    }
    // La vente sur place a sorti ses 6 tiges ; la réservation confirmée attend l'atelier
    expect((await db.manager.findOneByOrFail(Product, { id: product.id })).stockQuantity).toBe(14);
    await lifecycle.updateStatus(confirmed.id, { status: OrderStatus.PREPARING });
    expect((await db.manager.findOneByOrFail(Product, { id: product.id })).stockQuantity).toBe(8);
  });

  it('trente commandes en ligne simultanées avec livraison tiennent sur dix connexions', async () => {
    const { name } = await zone();
    const { product } = await pendingSale(5);
    // Une attente de connexion qui ne finit pas est une panne : elle doit échouer ici
    const pool = new DataSource({
      type: 'postgres', url, schema, entities: db.options.entities,
      extra: { options: `-c search_path=${schema},public`, max: 10, connectionTimeoutMillis: 5000 },
    });
    await pool.initialize();
    try {
      const crowded = await entryService(pool);
      const order = {
        ...webOrder(product, 'Affluence'),
        deliveryType: DeliveryType.LIVRAISON, deliveryZone: name, deliveryAddress: '1 rue des Roses',
      };
      const outcomes = await Promise.allSettled(Array.from({ length: 30 }, () =>
        crowded.create({ ...order, ...webOrder(product, 'Affluence'), ...{
          deliveryType: DeliveryType.LIVRAISON, deliveryZone: name, deliveryAddress: '1 rue des Roses',
        } })));
      expect(outcomes.filter((outcome) => outcome.status === 'rejected')).toEqual([]);
    } finally {
      await pool.destroy();
    }
  }, 30000);

  it('filtre la liste par statut, paiement, date de livraison et recherche, page par page', async () => {
    const marker = `Liste ${randomUUID().slice(0, 8)}`;
    const save = (suffix: string, extra: Partial<Order>) => db.manager.save(db.manager.create(Order, {
      customerName: `${marker} ${suffix}`, customerEmail: `${suffix}@liste.test`, customerPhone: '20000000',
      deliveryDate: new Date('2031-03-01'), deliveryType: DeliveryType.MAGASIN,
      deliveryZone: '', deliveryPrice: 0, totalAmount: 10, finalAmount: 10, ...extra,
    }));
    const first = await save('a', { createdAt: new Date('2031-01-01T10:00:00Z') });
    await save('b', {
      createdAt: new Date('2031-01-02T10:00:00Z'), status: OrderStatus.CONFIRMED,
      paymentStatus: PaymentStatus.PAID, deliveryDate: new Date('2031-03-05'),
    });
    const names = async (filters: Record<string, unknown>) =>
      (await queries.findAllPaginated({ search: marker, ...filters })).data.map((o) => o.customerName.slice(-1));

    expect(await names({})).toEqual(['b', 'a']);
    expect(await names({ status: OrderStatus.CONFIRMED })).toEqual(['b']);
    expect(await names({ paymentStatus: PaymentStatus.PENDING })).toEqual(['a']);
    expect(await names({ deliveryDateFrom: '2031-03-02' })).toEqual(['b']);
    expect(await names({ deliveryDateTo: '2031-03-02' })).toEqual(['a']);
    expect(await names({ search: first.orderNumber.toLowerCase() })).toEqual(['a']);
    expect(await names({ search: ' A@LISTE.test ' })).toEqual(['a']);
    expect(await queries.findAllPaginated({ search: marker, page: 2, limit: 1 }))
      .toMatchObject({ total: 2, page: 2, limit: 1, totalPages: 2, data: [{ id: first.id }] });
  });

  function catalogService() {
    return new BouquetsService(
      db.getRepository(Bouquet), db.getRepository(BouquetComposition),
      db.getRepository(Product), db.getRepository(Category),
      new SettingsService(db.getRepository(Setting)), db.getRepository(Color),
    );
  }

  // Un bouquet de six tiges et un produit à 100 tiges en stock
  async function sixStemBouquet(name: string) {
    const products = productsService();
    const catalog = catalogService();
    const category = await db.manager.save(db.manager.create(Category, { name: `Catégorie ${randomUUID()}` }));
    const product = await products.create({
      name: 'Lys', price: 3, unit: 'TIGE', stockQuantity: 100, maxStock: 500,
      stockAlertThreshold: 10, isAvailable: true,
    });
    const bouquet = await catalog.create({
      categoryId: category.id, name, description: 'Six tiges de saison', price: 30,
      status: BouquetStatus.AVAILABLE, compositions: [{ productId: product.id, quantity: 6 }],
    });
    const sell = () => entry.createWalkIn({
      customerName: 'Client', customerPhone: '20000000', deliveryType: DeliveryType.MAGASIN,
      deliveryDate: '2026-12-15', orderSource: OrderSource.MAGASIN,
      items: [{ productType: ProductType.BOUQUET, bouquetId: bouquet.id, bouquetName: bouquet.name,
        quantity: 1, unitPrice: 30 }],
      paymentAmount: 0, paymentStatus: PaymentStatus.PENDING,
    }, randomUUID());
    const stock = async () =>
      (await db.manager.findOneByOrFail(Product, { id: product.id })).stockQuantity;
    return { products, catalog, category, product, bouquet, sell, stock };
  }

  it('une annulation rend une seule fois ce qui est réellement sorti du stock', async () => {
    const { catalog, product, bouquet, sell, stock } = await sixStemBouquet('Annulation');
    const order = await sell();
    expect(await stock()).toBe(94);

    await catalog.removeComposition(bouquet.id, product.id);
    await catalog.addComposition(bouquet.id, { productId: product.id, quantity: 20 });

    const cancel = () => lifecycle.updateStatus(order.id, { status: OrderStatus.CANCELLED });
    const outcomes = await Promise.allSettled([cancel(), cancel()]);
    expect(outcomes.filter((result) => result.status === 'fulfilled')).toHaveLength(1);
    expect(await stock()).toBe(100);
    expect(await db.manager.findBy(StockMovement, { referenceId: order.id })).toEqual(
      expect.arrayContaining([
        expect.objectContaining({ movementType: 'OUT', quantity: 6, referenceType: 'ORDER' }),
        expect.objectContaining({ movementType: 'IN', quantity: 6, previousQuantity: 94, newQuantity: 100 }),
      ]),
    );
    expect(await db.manager.countBy(StockMovement, { referenceId: order.id })).toBe(2);
  });

  it('après le début de la préparation, l’admin choisit : remise en stock ou perte', async () => {
    const { sell, stock } = await sixStemBouquet('Préparation');
    const lost = await sell();
    const kept = await sell();
    for (const order of [lost, kept]) {
      await lifecycle.updateStatus(order.id, { status: OrderStatus.PREPARING });
    }
    await expect(lifecycle.updateStatus(lost.id, { status: OrderStatus.CANCELLED }))
      .rejects.toThrow('remis ou perdu');
    expect(await stock()).toBe(88);

    await lifecycle.updateStatus(lost.id, { status: OrderStatus.CANCELLED, stockDisposition: 'LOSS' });
    expect(await stock()).toBe(88);
    expect((await queries.findOne(lost.id)).statusHistory?.at(-1)?.note).toBe('Stock non remis (perte)');

    await lifecycle.updateStatus(kept.id, { status: OrderStatus.CANCELLED, stockDisposition: 'RETURN' });
    expect(await stock()).toBe(94);
  });

  it('un bouquet retiré disparaît du site et aucun mouvement de stock ne le ramène', async () => {
    const { products, catalog, product, bouquet, stock } = await sixStemBouquet('Retrait');
    const admin = await db.manager.save(User, {
      email: 'retrait@example.test', name: 'Gestion', passwordHash: 'test',
    });
    const status = async () => (await db.manager.findOneByOrFail(Bouquet, { id: bouquet.id })).status;

    await catalog.remove(bouquet.id);
    await expect(catalog.findBySlug(bouquet.slug!)).rejects.toThrow('introuvable');
    await expect(catalog.findPublicOne(bouquet.id)).rejects.toThrow('introuvable');
    await products.updateStock(product.id, { quantity: 0, operation: 'SET' }, admin.id);
    await products.updateStock(product.id, { quantity: 50, operation: 'ADD' }, admin.id);
    expect(await status()).toBe(BouquetStatus.RETIRED);

    // Remis en vente sans stock : la rupture est recalculée, pas saisie
    await products.updateStock(product.id, { quantity: 1, operation: 'SET' }, admin.id);
    await catalog.update(bouquet.id, { status: BouquetStatus.AVAILABLE });
    expect(await status()).toBe(BouquetStatus.OUT_OF_STOCK);
    await products.updateStock(product.id, { quantity: 99, operation: 'ADD' }, admin.id);
    expect(await status()).toBe(BouquetStatus.AVAILABLE);
    await expect(catalog.update(bouquet.id, { status: BouquetStatus.OUT_OF_STOCK }))
      .rejects.toThrow('calculée');

    // Renommer un produit ne touche ni à son unité ni à son stock
    await products.update(product.id, { name: 'Lys blanc' });
    expect(await db.manager.findOneByOrFail(Product, { id: product.id }))
      .toMatchObject({ name: 'Lys blanc', unit: 'TIGE' });
    expect(await stock()).toBe(100);
  });

  it('un bouquet en rupture ne se remet pas en vente sans stock', async () => {
    const { products, catalog, product, bouquet } = await sixStemBouquet('Rupture');
    const admin = await db.manager.save(User, {
      email: 'rupture@example.test', name: 'Gestion', passwordHash: 'test',
    });
    const status = async () => (await db.manager.findOneByOrFail(Bouquet, { id: bouquet.id })).status;
    // Seuil à zéro : seul le nombre de tiges nécessaires protège
    await db.manager.update(Product, product.id, { stockAlertThreshold: 0, stockQuantity: 0 });
    await db.manager.update(Bouquet, bouquet.id, { status: BouquetStatus.OUT_OF_STOCK });

    for (const status_ of [BouquetStatus.AVAILABLE, BouquetStatus.ON_ORDER]) {
      if (status_ === BouquetStatus.ON_ORDER) await catalog.update(bouquet.id, { status: status_ });
      await expect(catalog.update(bouquet.id, { status: BouquetStatus.AVAILABLE }))
        .rejects.toThrow('Stock insuffisant');
    }

    await catalog.update(bouquet.id, { status: BouquetStatus.RETIRED });
    await catalog.update(bouquet.id, { status: BouquetStatus.AVAILABLE });
    expect(await status()).toBe(BouquetStatus.OUT_OF_STOCK);
    await products.updateStock(product.id, { quantity: 1, operation: 'ADD' }, admin.id);
    expect(await status()).toBe(BouquetStatus.OUT_OF_STOCK);
    await products.updateStock(product.id, { quantity: 50, operation: 'ADD' }, admin.id);
    expect(await status()).toBe(BouquetStatus.AVAILABLE);
  });

  it('un retrait fait pendant un réassort n’est pas écrasé', async () => {
    const { product, bouquet } = await sixStemBouquet('Simultané');
    await db.manager.update(Bouquet, bouquet.id, { status: BouquetStatus.OUT_OF_STOCK });

    const retirement = db.createQueryRunner();
    await retirement.connect();
    await retirement.startTransaction();
    try {
      await retirement.manager.update(Bouquet, bouquet.id, { status: BouquetStatus.RETIRED });
      const restock = syncBouquetStock(db, { productIds: [product.id] });
      await new Promise((resolve) => setTimeout(resolve, 200));
      await retirement.commitTransaction();
      expect(await restock).toEqual({ soldOut: 0, restored: 0 });
    } finally {
      await retirement.release();
    }
    expect((await db.manager.findOneByOrFail(Bouquet, { id: bouquet.id })).status)
      .toBe(BouquetStatus.RETIRED);
  });

  it('une commande en ligne à retirer au magasin n’a pas besoin de zone', async () => {
    const { product } = await pendingSale(5);
    const order = await entry.create({
      customerName: 'Client', customerEmail: 'retrait@example.test', customerPhone: '21999002',
      deliveryType: DeliveryType.MAGASIN, shop: Shop.MIDOUN, clientRequestId: randomUUID(), ...booking(),
      items: [{
        productType: ProductType.CUSTOM, bouquetName: 'Composition', quantity: 1, unitPrice: 5,
        customComposition: [{ productId: product.id, productName: product.name, quantity: 1, unitPrice: 5 }],
      }],
    });
    expect(order.deliveryZone).toBe('');
  });

  const statusOf = async ({ id }: { id: string }) =>
    (await db.manager.findOneByOrFail(Bouquet, { id })).status;

  it('le statut suit le stock et le seuil saisis à la main', async () => {
    const { products, product, bouquet } = await sixStemBouquet('Saisie');
    const admin = await db.manager.save(User, {
      email: `saisie-${randomUUID()}@example.test`, name: 'Gestion', passwordHash: 'test',
    });
    await db.manager.update(Bouquet, bouquet.id, { isFeatured: true });

    await products.updateStock(product.id, { quantity: 0, operation: 'SET' }, admin.id);
    expect(await db.manager.findOneByOrFail(Bouquet, { id: bouquet.id }))
      .toMatchObject({ status: BouquetStatus.OUT_OF_STOCK, isFeatured: false });
    await products.updateStock(product.id, { quantity: 40, operation: 'ADD' }, admin.id);
    expect(await statusOf(bouquet)).toBe(BouquetStatus.AVAILABLE);

    // Le seuil se change depuis la fiche produit comme depuis la mise à jour du stock
    await products.update(product.id, { stockAlertThreshold: 50 });
    expect(await statusOf(bouquet)).toBe(BouquetStatus.OUT_OF_STOCK);
    await products.update(product.id, { stockAlertThreshold: 10 });
    expect(await statusOf(bouquet)).toBe(BouquetStatus.AVAILABLE);
    await products.updateStock(
      product.id, { quantity: 0, operation: 'ADD', stockAlertThreshold: 60 }, admin.id,
    );
    expect(await statusOf(bouquet)).toBe(BouquetStatus.OUT_OF_STOCK);
  });

  it('le statut suit la composition, dès la création', async () => {
    const { catalog, category, product, bouquet } = await sixStemBouquet('Composition');
    await catalog.removeComposition(bouquet.id, product.id);
    await catalog.addComposition(bouquet.id, { productId: product.id, quantity: 200 });
    expect(await statusOf(bouquet)).toBe(BouquetStatus.OUT_OF_STOCK);
    await catalog.removeComposition(bouquet.id, product.id);
    expect(await statusOf(bouquet)).toBe(BouquetStatus.AVAILABLE);

    const tooLarge = await catalog.create({
      categoryId: category.id, name: 'Trop grand', description: 'Plus de tiges que le stock',
      price: 30, status: BouquetStatus.AVAILABLE,
      compositions: [{ productId: product.id, quantity: 101 }],
    });
    expect(tooLarge.status).toBe(BouquetStatus.OUT_OF_STOCK);
  });

  it('un bouquet sur commande ou retiré garde son statut quand le stock bouge', async () => {
    const { catalog, products, product, bouquet, sell } = await sixStemBouquet('Sur commande');
    const admin = await db.manager.save(User, {
      email: `commande-${randomUUID()}@example.test`, name: 'Gestion', passwordHash: 'test',
    });
    await catalog.update(bouquet.id, { status: BouquetStatus.ON_ORDER });

    // La vente fait passer le stock sous le seuil, son annulation le rend
    await db.manager.update(Product, product.id, { stockAlertThreshold: 96 });
    const order = await sell();
    expect(await statusOf(bouquet)).toBe(BouquetStatus.ON_ORDER);
    await lifecycle.updateStatus(order.id, { status: OrderStatus.CANCELLED });
    expect(await statusOf(bouquet)).toBe(BouquetStatus.ON_ORDER);

    await products.updateStock(product.id, { quantity: 0, operation: 'SET' }, admin.id);
    expect(await statusOf(bouquet)).toBe(BouquetStatus.ON_ORDER);
    await catalog.update(bouquet.id, { status: BouquetStatus.RETIRED });
    await products.updateStock(product.id, { quantity: 200, operation: 'ADD' }, admin.id);
    expect(await statusOf(bouquet)).toBe(BouquetStatus.RETIRED);
  });

  it('le suivi public ne montre ni la note interne ni son auteur', async () => {
    const { sell } = await sixStemBouquet('Suivi');
    const { id } = await sell();
    await db.manager.update(Order, id, {
      notes: 'Client à rappeler', discountNotes: 'Geste commercial',
      customerEmail: 'suivi@example.test',
    });
    const order = await db.manager.findOneByOrFail(Order, { id });

    const found = await queries.findByOrderNumberWithToken(order.orderNumber, order.verificationToken);
    expect(found?.items).toHaveLength(1);
    expect(JSON.stringify(found)).not.toMatch(/Client à rappeler|Geste commercial|createdBy/);
    expect((await queries.findOne(id)).notes).toBe('Client à rappeler');
  });

  it('deux bouquets de même nom reçoivent deux adresses sans perdre les accents', async () => {
    const { catalog, category, bouquet } = await sixStemBouquet('Élégance d’été');
    const twin = await catalog.create({
      categoryId: category.id, name: 'Élégance d’été', description: 'Le même nom, un autre bouquet',
      price: 20,
    });
    expect([bouquet.slug, twin.slug]).toEqual(['elegance-dete', 'elegance-dete-2']);
  });

  it('une réservation garde sa note et ne se confirme pas sans article', async () => {
    const draft = await entry.createDraft({
      customerName: 'Cliente', customerPhone: '20000000', deliveryDate: '2026-12-15',
      deliveryType: DeliveryType.MAGASIN, orderSource: OrderSource.PHONE,
      notes: '  Rappeler avant midi ',
    }, randomUUID());
    expect((await queries.findOne(draft.id)).notes).toBe('Rappeler avant midi');
    await expect(lifecycle.updateStatus(draft.id, { status: OrderStatus.CONFIRMED }))
      .rejects.toThrow('au moins un article');
    expect((await queries.findOne(draft.id)).status).toBe(OrderStatus.DRAFT);
  });

  describe('remboursements', () => {
    /** Commande saisie sur place, encaissée en entier. */
    async function paidSale(status: OrderStatus = OrderStatus.CONFIRMED, amount = 60): Promise<Order> {
      const order = await db.manager.save(db.manager.create(Order, {
        customerName: 'Remboursée', customerEmail: '', customerPhone: '22000000',
        deliveryType: DeliveryType.MAGASIN, deliveryDate: new Date('2030-01-15'), deliveryZone: '',
        deliveryPrice: 0, totalAmount: amount, finalAmount: amount, status, orderSource: OrderSource.MAGASIN,
      }));
      await db.transaction((manager) => paymentsService().collectAtSale(manager, order.id, {
        amountCents: amount * 100, totalPaidCents: amount * 100, status: PaymentStatus.PAID,
      }));
      return order;
    }
    const reload = (id: string) => db.manager.findOneByOrFail(Order, { id });
    const userId = randomUUID();
    const refund = (orderId: string, amount: number, requestId = randomUUID()) =>
      paymentsService().refund(orderId, { amount, reason: 'Réclamation', requestId }, userId);

    it('garde l’encaissement à son jour et sort l’argent au jour du remboursement', async () => {
      const day = async (offset: number) => shopDay(new Date(Date.now() - offset * 86_400_000));
      const order = await paidSale(OrderStatus.DELIVERED);
      await db.query(`UPDATE order_payments SET paid_at = paid_at - interval '2 days' WHERE order_id = $1`, [order.id]);
      const before = { past: await cashJournal().getDailyPayments(await day(2)), today: await cashJournal().getDailyPayments() };
      const dashboard = new DashboardService(db);
      const revenueBefore = (await dashboard.getStats()).today.revenue;

      await refund(order.id, 60);

      const past = await cashJournal().getDailyPayments(await day(2));
      const today = await cashJournal().getDailyPayments();
      expect(past.totalCollected).toBe(before.past.totalCollected);
      expect(past.orders.map((o) => o.id)).toContain(order.id);
      expect(today.totalRefunded - before.today.totalRefunded).toBe(60);
      expect(today.netCollected - before.today.netCollected).toBe(-60);
      expect(today.netCash - before.today.netCash).toBe(-60);
      expect((await dashboard.getStats()).today.revenue - revenueBefore).toBe(-60);
      expect(await reload(order.id)).toMatchObject({
        paidAmount: 60, refundedAmount: 60, status: OrderStatus.DELIVERED, paymentStatus: PaymentStatus.REFUNDED,
      });
    });

    it('n’accepte qu’un des deux remboursements simultanés du tout', async () => {
      const order = await paidSale(OrderStatus.DELIVERED);
      const results = await Promise.allSettled([refund(order.id, 60), refund(order.id, 60)]);
      expect(results.map((r) => r.status).sort()).toEqual(['fulfilled', 'rejected']);
      expect((await reload(order.id)).refundedAmount).toBe(60);
    });

    it('ne rembourse qu’une fois la même saisie', async () => {
      const order = await paidSale(OrderStatus.DELIVERED);
      const requestId = randomUUID();
      const [first, second] = await Promise.all([refund(order.id, 20, requestId), refund(order.id, 20, requestId)]);
      expect(second.id).toBe(first.id);
      expect((await reload(order.id)).refundedAmount).toBe(20);
      await expect(refund(order.id, 10, requestId)).rejects.toThrow('déjà servi');
    });

    it('refuse de rembourser une commande en cours, ou plus que l’encaissé', async () => {
      const active = await paidSale(OrderStatus.CONFIRMED);
      await expect(refund(active.id, 10)).rejects.toThrow('livrée ou annulée');
      const delivered = await paidSale(OrderStatus.DELIVERED);
      await expect(refund(delivered.id, 60.01)).rejects.toThrow('ne peut pas dépasser');
    });

    it('exige un choix et un motif pour annuler une commande payée', async () => {
      const order = await paidSale();
      const cancel = (extra: object) =>
        lifecycle.updateStatus(order.id, { status: OrderStatus.CANCELLED, ...extra }, userId);
      await expect(cancel({})).rejects.toThrow('ce que devient l’argent');
      await expect(cancel({ refundChoice: 'NONE', refundReason: '  ' })).rejects.toThrow('ce que devient l’argent');
      expect((await reload(order.id)).status).toBe(OrderStatus.CONFIRMED);

      await cancel({ refundChoice: 'NOW', refundAmount: 60, refundReason: 'Fleurs indisponibles', refundHandedTo: 'Son frère' });
      expect(await reload(order.id)).toMatchObject({ refundedAmount: 60, refundPending: false });
      const journal = await cashJournal().getDailyPayments();
      expect(journal.orders.find((o) => o.id === order.id)).toMatchObject({ remainingAmount: 0 });
      expect(journal.refunds.find((r) => r.orderId === order.id)).toMatchObject({
        reason: 'Fleurs indisponibles', createdBy: userId, handedTo: 'Son frère',
      });
    });

    it('garde « à rembourser » jusqu’au solde, ou jusqu’à la clôture demandée', async () => {
      const later = async () => {
        const order = await paidSale();
        await lifecycle.updateStatus(order.id, {
          status: OrderStatus.CANCELLED, refundChoice: 'LATER', refundReason: 'Client absent',
        }, userId);
        return order;
      };
      const first = await later();
      expect(await reload(first.id)).toMatchObject({ refundPending: true, refundedAmount: 0 });
      const listed = await queries.findAllPaginated({ refundPending: 'true', limit: 100 });
      expect(listed.data.map((o) => o.id)).toContain(first.id);
      await refund(first.id, 20);
      expect((await reload(first.id)).refundPending).toBe(true);
      await refund(first.id, 40);
      expect((await reload(first.id)).refundPending).toBe(false);

      const second = await later();
      await paymentsService().refund(second.id, {
        amount: 30, reason: 'Accord à moitié', requestId: randomUUID(), closes: true,
      }, userId);
      expect(await reload(second.id)).toMatchObject({ refundPending: false, refundedAmount: 30 });
    });

    it('annule une écriture le jour même, sans la faire disparaître', async () => {
      const order = await paidSale(OrderStatus.DELIVERED);
      const entry = await refund(order.id, 60);
      const before = await cashJournal().getDailyPayments();
      await paymentsService().voidRefund(order.id, entry.id, 'Mauvaise commande', userId);
      const after = await cashJournal().getDailyPayments();
      expect(after.totalRefunded - before.totalRefunded).toBe(-60);
      expect(after.refunds.find((r) => r.id === entry.id)).toMatchObject({ voidReason: 'Mauvaise commande' });
      expect(await reload(order.id)).toMatchObject({ refundedAmount: 0, paymentStatus: PaymentStatus.PAID });
      await expect(paymentsService().voidRefund(order.id, entry.id, 'Encore', userId)).rejects.toThrow('déjà annulée');

      const old = await refund(order.id, 10);
      await db.query(`UPDATE order_refunds SET refunded_at = refunded_at - interval '1 day' WHERE id = $1`, [old.id]);
      await expect(paymentsService().voidRefund(order.id, old.id, 'Trop tard', userId)).rejects.toThrow('le jour même');
    });

    const cancelAs = (orderId: string, refundChoice: 'NOW' | 'LATER' | 'NONE', refundAmount?: number) =>
      lifecycle.updateStatus(orderId, {
        status: OrderStatus.CANCELLED, refundChoice, refundAmount, refundReason: 'Motif',
      }, userId);

    it('ne remet pas « à rembourser » une commande dont la boutique ne rend rien', async () => {
      const order = await paidSale();
      await cancelAs(order.id, 'NONE');
      const entry = await refund(order.id, 10);
      await paymentsService().voidRefund(order.id, entry.id, 'Erreur', userId);
      expect(await reload(order.id)).toMatchObject({ refundPending: false, refundedAmount: 0 });
    });

    it('remet à rendre un « rendu maintenant » annulé', async () => {
      const order = await paidSale();
      await cancelAs(order.id, 'NOW', 60);
      const [entry] = await paymentsService().findRefunds(order.id);
      await paymentsService().voidRefund(order.id, entry.id, 'Erreur', userId);
      expect(await reload(order.id)).toMatchObject({ refundPending: true, refundedAmount: 0 });
    });

    it('garde le solde dû d’une commande livrée payée en partie', async () => {
      const order = await paidSale(OrderStatus.DELIVERED);
      await db.manager.update(Order, order.id, { finalAmount: 100, paymentStatus: PaymentStatus.PARTIAL });
      await refund(order.id, 60);
      expect(await reload(order.id)).toMatchObject({ refundedAmount: 60, paymentStatus: PaymentStatus.PARTIAL });
    });

    it('n’inscrit pas en caisse un montant que la personne n’a pas vu', async () => {
      const order = await paidSale();
      await expect(cancelAs(order.id, 'NOW')).rejects.toThrow('vérifiez avant de confirmer');
      await expect(cancelAs(order.id, 'NOW', 40)).rejects.toThrow('60.00 TND');
      await expect(cancelAs(order.id, 'NONE', 40)).rejects.toThrow('60.00 TND');
      expect(await reload(order.id)).toMatchObject({ status: OrderStatus.CONFIRMED, refundedAmount: 0 });
    });

    it('clôt sans rien rendre une commande « à rembourser », et l’annulation d’écriture la rouvre', async () => {
      const order = await paidSale();
      await cancelAs(order.id, 'LATER');
      const entry = await refund(order.id, 20);
      await paymentsService().closeRefund(order.id, 'Accord avec le client', userId);
      expect(await reload(order.id)).toMatchObject({
        refundPending: false, refundClosedReason: 'Accord avec le client', refundClosedBy: userId,
      });
      await expect(paymentsService().closeRefund(order.id, 'Encore', userId)).rejects.toThrow('à rembourser');
      await paymentsService().voidRefund(order.id, entry.id, 'Erreur', userId);
      expect(await reload(order.id)).toMatchObject({ refundPending: true, refundClosedReason: null });
    });
  });

  describe('stock promis pour aujourd’hui', () => {
    it('ne revend pas les fleurs d’une commande confirmée non préparée', async () => {
      const product = await db.manager.save(Product, {
        name: 'Fleur promise', description: '', price: 4, stockQuantity: 3, stockAlertThreshold: 0,
      });
      await entry.createWalkIn(
        {
          customerName: 'Sur place', customerPhone: '+21620000000', orderSource: OrderSource.MAGASIN,
          deliveryType: DeliveryType.MAGASIN, deliveryDate: shopDay(),
          items: [{ productType: ProductType.CUSTOM, bouquetName: 'Une tige', quantity: 1, unitPrice: 4,
            customComposition: [{ productId: product.id, productName: product.name, quantity: 1, unitPrice: 4 }] }],
          paymentStatus: PaymentStatus.PENDING, paymentAmount: 0,
        },
        randomUUID(),
      );
      // Remise « confirmée, pas encore préparée » : la tige retourne en rayon mais reste promise
      await db.manager.update(Order, { customerName: 'Sur place' }, { stockTakenAt: null });
      await db.manager.update(Product, product.id, { stockQuantity: 2 });
      const lines = (quantity: number) => db.transaction((manager) => buildWebOrderLines(
        manager, [{ ...webOrder(product, 'Web').items[0], quantity }], shopDay(),
      ));

      await expect(lines(2)).rejects.toThrow('Stock insuffisant');
      await expect(lines(1)).resolves.toBeDefined();
    });
  });

  describe('saisie sûre et cadeau', () => {
    const fresh = async (name: string) => {
      const product = await db.manager.save(Product, {
        name, description: '', price: 4, stockQuantity: 2, stockAlertThreshold: 0,
      });
      return { product, order: { ...webOrder(product, name), clientRequestId: randomUUID() } };
    };

    it('ne crée qu’une commande pour deux envois simultanés du même identifiant', async () => {
      const { order } = await fresh('Double clic');
      const [first, second] = await Promise.all([entry.create(order), entry.create(order)]);

      expect(second.id).toBe(first.id);
      expect(await db.manager.countBy(Order, { customerName: 'Double clic' })).toBe(1);
      await expect(entry.create({ ...order, customerName: 'Autre' })).rejects.toMatchObject({ status: 409 });
    });

    it('ne contrôle le stock que pour une commande du jour', async () => {
      const { order } = await fresh('Plus tard');
      const many = { ...order, items: [{ ...order.items[0], quantity: 5 }] };
      await expect(entry.create(many)).resolves.toMatchObject({ stockTakenAt: null });
    });

    it('exige un destinataire pour un cadeau livré, et un numéro tunisien à joindre', async () => {
      const { name } = await zone();
      const { order } = await fresh('Cadeau');
      const delivery = {
        ...order, deliveryType: DeliveryType.LIVRAISON, deliveryZone: name, customerPhone: '+33612345678',
      };
      await expect(entry.create(delivery)).rejects.toThrow('numéro tunisien');

      const gift = await entry.create({
        ...delivery, clientRequestId: randomUUID(), isGift: true, recipientName: 'Salma',
        recipientPhone: '+21622000000', cardMessage: 'Joyeux anniversaire', cardAnonymous: true,
        paymentChoice: PaymentChoice.SHOP,
      });
      expect(gift).toMatchObject({ isGift: true, recipientName: 'Salma', cardAnonymous: true });

      const retention = new OrderRetentionService(db);
      await db.manager.update(Order, gift.id, { closedAt: new Date(Date.now() - 89 * 86_400_000) });
      await retention.eraseRecipients();
      expect((await db.manager.findOneByOrFail(Order, { id: gift.id })).recipientName).toBe('Salma');
      await db.manager.update(Order, gift.id, { closedAt: new Date(Date.now() - 91 * 86_400_000) });
      await retention.eraseRecipients();
      expect(await db.manager.findOneByOrFail(Order, { id: gift.id })).toMatchObject({
        recipientName: null, recipientPhone: null, cardMessage: null, deliveryAddress: null,
        customerName: 'Cadeau',
      });
    });
  });

  describe('atelier', () => {
    const florist = (shop = Shop.MIDOUN) => ({ id: randomUUID(), role: Role.FLEURISTE, shop });
    const workshop = () => new WorkshopService(db, lifecycle);
    /** Une vente confirmée dont les tiges sont encore au stock (la vente au comptoir les sort). */
    async function waiting(name: string) {
      const sale = await sixStemBouquet(`${name} ${randomUUID()}`);
      const { id } = await sale.sell();
      await lifecycle.updateStatus(id, { status: OrderStatus.PREPARING });
      await lifecycle.updateStatus(id, { status: OrderStatus.CONFIRMED });
      return { ...sale, id };
    }

    it('commencer, revenir, recommencer ne sort les tiges qu’une fois', async () => {
      const { sell, stock } = await sixStemBouquet(`Atelier ${randomUUID()}`);
      const { id } = await sell();
      const actor = florist();
      const emails = await db.manager.count(Job);

      await workshop().move(actor, id, OrderStatus.CONFIRMED, OrderStatus.PREPARING);
      expect(await stock()).toBe(94);
      await workshop().move(actor, id, OrderStatus.PREPARING, OrderStatus.CONFIRMED);
      expect(await stock()).toBe(100);
      expect((await db.manager.findOneByOrFail(Order, { id })).stockTakenAt).toBeNull();
      await workshop().move(actor, id, OrderStatus.CONFIRMED, OrderStatus.PREPARING);
      await workshop().move(actor, id, OrderStatus.PREPARING, OrderStatus.READY);
      await workshop().move(actor, id, OrderStatus.READY, OrderStatus.PREPARING);
      expect(await stock()).toBe(94);
      expect(await db.manager.count(Job)).toBe(emails);
    });

    it('refuse l’autre boutique, la colonne périmée et ce qui n’est pas un pas d’atelier', async () => {
      const { id, stock } = await waiting('Cloison');
      await expect(workshop().move(florist(Shop.HOUMT_SOUK), id, OrderStatus.CONFIRMED, OrderStatus.PREPARING))
        .rejects.toThrow('introuvable');
      await expect(workshop().move(florist(), id, OrderStatus.PREPARING, OrderStatus.READY))
        .rejects.toThrow('autre écran');
      await expect(workshop().move(florist(), id, OrderStatus.CONFIRMED, OrderStatus.READY))
        .rejects.toThrow('non autorisée');
      expect(await stock()).toBe(100);
    });

    it('ne montre ni montant ni coordonnées, et garde une fleuriste dans sa boutique', async () => {
      const { id, product } = await waiting('Vue');
      await lifecycle.setWorkshopNote(id, 'Sans ruban rose');
      // Un retrait n’a pas de zone
      expect((await workshop().day(florist(), '2026-12-15')).orders.find((order) => order.id === id)?.deliveryZone).toBeNull();
      await db.manager.update(Order, id, {
        deliveryType: DeliveryType.LIVRAISON, deliveryZone: 'Aghir',
        notes: 'interne 20000000', isGift: true, recipientName: 'Ines', recipientPhone: '21000000',
        cardMessage: 'Joyeux anniversaire', cardAnonymous: true, deliveryAddress: 'Rue des Jasmins',
      });

      const day = await workshop().day(florist(), '2026-12-15', Shop.HOUMT_SOUK);
      expect(day.shop).toBe(Shop.MIDOUN);
      const card = day.orders.find((order) => order.id === id)!;
      expect(Object.keys(card).sort()).toEqual([
        'cardMessage', 'date', 'deliveryType', 'deliveryZone', 'id', 'lines', 'orderNumber', 'recipientName',
        'signature', 'slotEnd', 'slotStart', 'status', 'workshopNote',
      ]);
      expect(card).toMatchObject({ workshopNote: 'Sans ruban rose', recipientName: 'Ines', signature: null, deliveryZone: 'Aghir' });
      expect(card.lines[0].composition).toEqual([{ name: 'Lys', quantity: 6 }]);
      expect(JSON.stringify(day)).not.toMatch(/20000000|21000000|Jasmins|example\.test/);
      expect(day.stems.find((stem) => stem.productId === product.id))
        .toMatchObject({ needed: expect.any(Number), inStock: 100, missing: 0 });
    });

    it('garde à l’écran une commande d’un jour passé, prête ou annulée le jour même', async () => {
      const { id } = await waiting('Hier');
      await db.manager.update(Order, id, { deliveryDate: addDays(shopDay(), -1) as unknown as Date });
      const seen = async () => (await workshop().day(florist())).orders.find((order) => order.id === id)?.status;

      await workshop().move(florist(), id, OrderStatus.CONFIRMED, OrderStatus.PREPARING);
      await workshop().move(florist(), id, OrderStatus.PREPARING, OrderStatus.READY);
      expect(await seen()).toBe(OrderStatus.READY);

      await lifecycle.updateStatus(id, { status: OrderStatus.CANCELLED, stockDisposition: 'RETURN' });
      expect(await seen()).toBe(OrderStatus.CANCELLED);
      // Annulée un autre jour : elle ne revient pas sur l'écran
      await db.query(`UPDATE "${schema}".orders SET closed_at = closed_at - interval '2 days' WHERE id = $1`, [id]);
      expect(await seen()).toBeUndefined();
    });

    it('compte les retards de l’autre boutique dans ce qui manque', async () => {
      const { id, product, sell } = await waiting('Retard ailleurs');
      const other = (await sell()).id;
      await lifecycle.updateStatus(other, { status: OrderStatus.PREPARING });
      await lifecycle.updateStatus(other, { status: OrderStatus.CONFIRMED });
      await db.manager.update(Order, id, { deliveryDate: shopDay() as unknown as Date });
      await db.manager.update(Order, other, {
        shop: Shop.HOUMT_SOUK, deliveryDate: addDays(shopDay(), -1) as unknown as Date,
      });
      // Six tiges ici et six en retard là-bas, pour dix au stock
      await db.manager.update(Product, product.id, { stockQuantity: 10 });

      const day = await workshop().day(florist());
      expect(day.stems.find((stem) => stem.productId === product.id)).toMatchObject({ needed: 6, missing: 2 });
    });

    it('nomme le produit qui manque', async () => {
      const { id, product } = await waiting('Pénurie');
      await db.manager.update(Product, product.id, { stockQuantity: 2 });
      await expect(workshop().move(florist(), id, OrderStatus.CONFIRMED, OrderStatus.PREPARING))
        .rejects.toThrow('Stock insuffisant : Lys (il en manque 4)');
      const day = await workshop().day(florist(), '2026-12-15');
      expect(day.stems.find((stem) => stem.productId === product.id)!.missing).toBeGreaterThan(0);
    });
  });

  describe('créneaux', () => {
    const inDays = 20;
    const date = () => addDays(shopDay(), inDays);
    let small: DeliverySlot;
    let product: Product;

    beforeAll(async () => {
      small = await db.manager.save(DeliverySlot, {
        weekday: weekdayOf(date()), startTime: '14:00', endTime: '18:00', capacity: 10,
      });
      product = await db.manager.save(Product, {
        name: 'Fleur à créneau', description: '', price: 2, stockQuantity: 1000, stockAlertThreshold: 0,
      });
    });

    const order = (over: Partial<Parameters<OrderEntryService['create']>[0]> = {}) => ({
      ...webOrder(product, 'Créneau'), deliveryDate: date(), slotId: small.id, ...over,
    });
    const taken = async (day = date()) =>
      (await slotsService.calendar({ from: day, to: day }))[0].slots.find((slot) => slot.slotId === small.id)!.taken;

    it('trente commandes simultanées sur dix places : dix passent', async () => {
      const results = await Promise.allSettled(Array.from({ length: 30 }, () => entry.create(order())));

      expect(results.filter(({ status }) => status === 'fulfilled')).toHaveLength(10);
      for (const result of results) {
        if (result.status === 'rejected') expect(result.reason).toMatchObject({ status: 409 });
      }
      expect(await taken()).toBe(10);
    }, 30000);

    it('rend la place dès l’annulation', async () => {
      const [first] = await db.manager.findBy(Order, { slotId: small.id });
      await lifecycle.updateStatus(first.id, { status: OrderStatus.CANCELLED });

      expect(await taken()).toBe(9);
      const stored = await entry.create(order());
      // Relu en base : sans les secondes que PostgreSQL ajoute
      expect(await db.manager.findOneByOrFail(Order, { id: stored.id })).toMatchObject({
        slotStart: expect.stringMatching(/^\d{2}:\d{2}$/),
        slotEnd: expect.stringMatching(/^\d{2}:\d{2}$/),
        deliveryTime: expect.stringMatching(/^\d{2}:\d{2}$/),
      });
    });

    it('refuse une date passée, un créneau inconnu, un autre jour ou un jour fermé', async () => {
      await expect(entry.create(order({ deliveryDate: addDays(date(), -28) }))).rejects.toMatchObject({ status: 409 });
      await expect(entry.create(order({ deliveryDate: addDays(date(), 700) }))).rejects.toMatchObject({ status: 409 });
      await expect(entry.create(order({ slotId: randomUUID() }))).rejects.toMatchObject({ status: 400 });
      await expect(entry.create(order({ deliveryDate: addDays(date(), 1) }))).rejects.toMatchObject({ status: 400 });

      const next = addDays(date(), 7);
      const closed = await slotsService.closeDay(next, 'Fête');
      expect(closed.orders).toEqual([]);
      await expect(entry.create(order({ deliveryDate: next }))).rejects.toMatchObject({ status: 409 });
      await slotsService.reopenDay(next);
      await expect(entry.create(order({ deliveryDate: next }))).resolves.toBeDefined();
    });

    it('garde une journée fermée quand un créneau s’ajoute, et rend ses capacités à la réouverture', async () => {
      const day = addDays(date(), 35);
      await slotsService.setDay(small.id, day, { capacity: 3, note: 'Mariage' });
      await slotsService.closeDay(day);
      const added = await slotsService.create({
        weekday: weekdayOf(day), startTime: '07:00', endTime: '08:00', capacity: 4,
      });

      await expect(entry.create(order({ deliveryDate: day, slotId: added.id }))).rejects.toMatchObject({ status: 409 });
      const open = await slotsService.availability({ from: day, to: day, type: DeliveryType.MAGASIN, quantity: 1 });
      expect(open).toEqual([]);

      await slotsService.reopenDay(day);
      const [calendar] = await slotsService.calendar({ from: day, to: day });
      expect(calendar.closed).toBe(false);
      expect(calendar.slots.find((slot) => slot.slotId === small.id)).toMatchObject({ capacity: 3, exception: true });
      await db.manager.delete(DeliverySlot, added.id);
    });

    it('confirme une réservation dont le créneau a été désactivé depuis', async () => {
      const day = addDays(date(), 21);
      const draft = await entry.createDraft(
        {
          customerName: 'Créneau retiré', customerPhone: '+21620000000', orderSource: OrderSource.PHONE,
          deliveryType: DeliveryType.MAGASIN, deliveryDate: day, slotId: small.id,
        },
        randomUUID(),
      );
      await slotsService.update(small.id, { isActive: false });
      try {
        await expect(entry.create(order({ deliveryDate: day }))).rejects.toMatchObject({ status: 400 });
        await expect(
          lifecycle.reschedule(draft.id, { deliveryDate: day, slotId: small.id }),
        ).resolves.toBeDefined();
        await expect(
          lifecycle.reschedule(draft.id, { deliveryDate: addDays(day, 7), slotId: small.id }),
        ).rejects.toMatchObject({ status: 400 });
        await expect(
          entry.confirmDraftWithItems(draft.id, {
            items: [{ productType: ProductType.BOUQUET, bouquetName: 'Libre', quantity: 1, unitPrice: 5 }],
            paymentStatus: PaymentStatus.PENDING, paymentAmount: 0,
          }),
        ).resolves.toMatchObject({ status: OrderStatus.CONFIRMED });
      } finally {
        await slotsService.update(small.id, { isActive: true });
      }
    });

    it('laisse l’admin dépasser après confirmation, et déplacer une commande', async () => {
      const draft = {
        customerName: 'Au téléphone', customerPhone: '20000000', deliveryDate: date(), slotId: small.id,
        deliveryType: DeliveryType.MAGASIN, orderSource: OrderSource.PHONE,
      };
      await expect(entry.createDraft(draft, randomUUID())).rejects.toThrow('Confirmez le dépassement');
      const extra = await entry.createDraft({ ...draft, overbook: true }, randomUUID());
      expect(await taken()).toBe(11);

      const later = addDays(date(), 14);
      await lifecycle.reschedule(extra.id, { deliveryDate: later, slotId: small.id });
      expect(await taken()).toBe(10);
      expect(await taken(later)).toBe(1);
    });

    it('montre les créneaux complets sans dire combien il reste au-delà de trois', async () => {
      const query = { from: date(), to: date(), type: DeliveryType.MAGASIN, quantity: 1 };
      const full = (await slotsService.availability(query)).find((slot) => slot.slotId === small.id);
      expect(full).toMatchObject({ available: false, remaining: 0 });
      const open = (await slotsService.availability({ ...query, from: addDays(date(), 14), to: addDays(date(), 14) }))
        .find((slot) => slot.slotId === small.id);
      expect(open).toMatchObject({ available: true });
      expect(open).not.toHaveProperty('remaining');
    });
  });
});
