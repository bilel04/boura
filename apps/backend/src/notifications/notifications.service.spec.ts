import { Test, TestingModule } from '@nestjs/testing';
import { getRepositoryToken } from '@nestjs/typeorm';

import { NotificationsService } from './notifications.service';
import {
  Notification,
  NotificationType,
} from './entities/notification.entity';
import { NotificationsGateway } from './notifications.gateway';
import { OrderCreatedEvent } from './events/order-created.event';
import { OrderCancelledEvent } from './events/order-cancelled.event';
import { LowStockEvent } from './events/low-stock.event';
import { DraftOrderConfirmedEvent } from './events/order-confirmed.event';

// ── Helpers ───────────────────────────────────────────────────────────────────

function makeNotification(overrides: Partial<Notification> = {}): Notification {
  return {
    id: 'notif-uuid',
    type: NotificationType.NEW_ORDER,
    payload: {
      orderId: 'order-uuid',
      orderNumber: 'BOU-001',
      customerName: 'Jean',
      totalAmount: 100,
      itemCount: 2,
      deliveryZone: 'Houmet Souk',
    },
    readBy: [],
    createdAt: new Date('2025-01-01'),
    ...overrides,
  } as Notification;
}

// ── QueryBuilder mock ─────────────────────────────────────────────────────────

function makeQb(overrides: Partial<Record<string, jest.Mock>> = {}) {
  const qb: Record<string, jest.Mock> = {
    where: jest.fn().mockReturnThis(),
    andWhere: jest.fn().mockReturnThis(),
    orderBy: jest.fn().mockReturnThis(),
    addOrderBy: jest.fn().mockReturnThis(),
    take: jest.fn().mockReturnThis(),
    getMany: jest.fn().mockResolvedValue([]),
    getCount: jest.fn().mockResolvedValue(0),
    ...overrides,
  };
  return qb;
}

// ── Mocks ─────────────────────────────────────────────────────────────────────

const mockNotificationsRepo = {
  create: jest.fn(),
  save: jest.fn(),
  query: jest.fn(),
  createQueryBuilder: jest.fn(),
};

const mockGateway = {
  broadcastToAdmins: jest.fn(),
};

// ── Suite ─────────────────────────────────────────────────────────────────────

describe('NotificationsService', () => {
  let service: NotificationsService;

  beforeEach(async () => {
    jest.clearAllMocks();

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        NotificationsService,
        { provide: getRepositoryToken(Notification), useValue: mockNotificationsRepo },
        { provide: NotificationsGateway, useValue: mockGateway },
      ],
    }).compile();

    service = module.get<NotificationsService>(NotificationsService);

    // Setup par défaut : persist réussit
    const savedNotif = makeNotification();
    mockNotificationsRepo.create.mockReturnValue(savedNotif);
    mockNotificationsRepo.save.mockResolvedValue(savedNotif);
  });

  // ── handleOrderCreated() ───────────────────────────────────────────────────

  describe('handleOrderCreated()', () => {
    const event = new OrderCreatedEvent({
      orderId: 'order-uuid',
      orderNumber: 'BOU-001',
      customerName: 'Jean',
      totalAmount: 100,
      itemCount: 2,
      deliveryZone: 'Houmet Souk',
    });

    it('persiste une notification de type NEW_ORDER', async () => {
      await service.handleOrderCreated(event);

      expect(mockNotificationsRepo.create).toHaveBeenCalledWith(
        expect.objectContaining({ type: NotificationType.NEW_ORDER }),
      );
      expect(mockNotificationsRepo.save).toHaveBeenCalledTimes(1);
    });

    it('broadcast la notification aux admins via le gateway', async () => {
      const notif = makeNotification({ type: NotificationType.NEW_ORDER });
      mockNotificationsRepo.save.mockResolvedValue(notif);

      await service.handleOrderCreated(event);

      expect(mockGateway.broadcastToAdmins).toHaveBeenCalledWith('notification:new', notif);
    });

    it('persiste le payload de l\'event', async () => {
      await service.handleOrderCreated(event);

      expect(mockNotificationsRepo.create).toHaveBeenCalledWith(
        expect.objectContaining({ payload: event.payload }),
      );
    });

    it('définit expiresAt à 2 jours dans le futur', async () => {
      const before = Date.now();
      await service.handleOrderCreated(event);
      const after = Date.now();

      const createCall = mockNotificationsRepo.create.mock.calls[0][0];
      const expiresAt: Date = createCall.expiresAt;

      const twodays = 2 * 24 * 60 * 60 * 1000;
      expect(expiresAt.getTime()).toBeGreaterThanOrEqual(before + twodays - 100);
      expect(expiresAt.getTime()).toBeLessThanOrEqual(after + twodays + 100);
    });
  });

  // ── handleOrderCancelled() ─────────────────────────────────────────────────

  describe('handleOrderCancelled()', () => {
    const event = new OrderCancelledEvent({
      orderId: 'order-uuid',
      orderNumber: 'BOU-001',
      customerName: 'Jean',
      totalAmount: 100,
    });

    it('persiste une notification de type ORDER_CANCELLED', async () => {
      await service.handleOrderCancelled(event);

      expect(mockNotificationsRepo.create).toHaveBeenCalledWith(
        expect.objectContaining({ type: NotificationType.ORDER_CANCELLED }),
      );
    });

    it('broadcast aux admins après persistance', async () => {
      await service.handleOrderCancelled(event);

      expect(mockGateway.broadcastToAdmins).toHaveBeenCalledWith(
        'notification:new',
        expect.any(Object),
      );
    });
  });

  // ── handleLowStock() ───────────────────────────────────────────────────────

  describe('handleLowStock()', () => {
    const event = new LowStockEvent({
      productId: 'prod-uuid',
      productName: 'Rose Rouge',
      currentStock: 3,
      threshold: 10,
    });

    it('persiste une notification de type LOW_STOCK', async () => {
      await service.handleLowStock(event);

      expect(mockNotificationsRepo.create).toHaveBeenCalledWith(
        expect.objectContaining({ type: NotificationType.LOW_STOCK }),
      );
    });

    it('broadcast aux admins', async () => {
      await service.handleLowStock(event);

      expect(mockGateway.broadcastToAdmins).toHaveBeenCalledTimes(1);
    });
  });

  // ── handleDraftOrderConfirmed() ────────────────────────────────────────────

  describe('handleDraftOrderConfirmed()', () => {
    const event = new DraftOrderConfirmedEvent({
      orderId: 'order-uuid',
      orderNumber: 'BOU-001',
      customerName: 'Jean',
      totalAmount: 200,
    });

    it('persiste une notification de type DRAFT_ORDER_CONFIRMED', async () => {
      await service.handleDraftOrderConfirmed(event);

      expect(mockNotificationsRepo.create).toHaveBeenCalledWith(
        expect.objectContaining({ type: NotificationType.DRAFT_ORDER_CONFIRMED }),
      );
    });
  });

  // ── markAsRead() ───────────────────────────────────────────────────────────

  describe('markAsRead()', () => {
    it('appelle la requête SQL array_append avec les bons paramètres', async () => {
      mockNotificationsRepo.query.mockResolvedValue(undefined);

      await service.markAsRead('notif-uuid', 'admin-uuid');

      expect(mockNotificationsRepo.query).toHaveBeenCalledWith(
        expect.stringContaining('array_append'),
        ['admin-uuid', 'notif-uuid'],
      );
    });

    it('utilise un guard NOT (...= ANY(read_by)) pour éviter les doublons', async () => {
      mockNotificationsRepo.query.mockResolvedValue(undefined);

      await service.markAsRead('notif-uuid', 'admin-uuid');

      const sql: string = mockNotificationsRepo.query.mock.calls[0][0];
      expect(sql).toContain('NOT');
      expect(sql).toContain('ANY(read_by)');
    });
  });

  // ── markAllAsRead() ────────────────────────────────────────────────────────

  describe('markAllAsRead()', () => {
    it('marque toutes les notifications comme lues pour l\'adminId donné', async () => {
      mockNotificationsRepo.query.mockResolvedValue(undefined);

      await service.markAllAsRead('admin-uuid');

      expect(mockNotificationsRepo.query).toHaveBeenCalledWith(
        expect.stringContaining('array_append'),
        ['admin-uuid'],
      );
    });

    it('ne filtre pas sur un id de notification spécifique (affecte toutes les non lues)', async () => {
      mockNotificationsRepo.query.mockResolvedValue(undefined);

      await service.markAllAsRead('admin-uuid');

      // La query ne reçoit qu'un seul paramètre : l'adminId
      // Un WHERE id = $2 ajouterait un 2e paramètre dans le tableau
      const params: unknown[] = mockNotificationsRepo.query.mock.calls[0][1];
      expect(params).toHaveLength(1);
      expect(params[0]).toBe('admin-uuid');
    });
  });

  describe('inbox()', () => {
    it('présente le statut pour le compte courant et masque les identifiants de lecture', async () => {
      const read = makeNotification({ id: 'read', readBy: ['admin-uuid'] });
      const unread = makeNotification({ id: 'unread', readBy: ['other-admin'] });
      const qb = makeQb({ getMany: jest.fn().mockResolvedValue([read, unread]) });
      mockNotificationsRepo.createQueryBuilder.mockReturnValue(qb);

      const result = await service.inbox('admin-uuid');

      expect(result.map(({ id, isRead }) => ({ id, isRead }))).toEqual([
        { id: 'read', isRead: true },
        { id: 'unread', isRead: false },
      ]);
      expect(result[0]).not.toHaveProperty('readBy');
      expect(qb.where).toHaveBeenCalledWith(expect.stringContaining('expires_at'));
      expect(qb.take).toHaveBeenCalledWith(50);
    });
  });

  // ── countUnread() ──────────────────────────────────────────────────────────

  describe('countUnread()', () => {
    it('retourne le nombre de notifications non lues pour l\'admin', async () => {
      const qb = makeQb({ getCount: jest.fn().mockResolvedValue(7) });
      mockNotificationsRepo.createQueryBuilder.mockReturnValue(qb);

      const count = await service.countUnread('admin-uuid');

      expect(count).toBe(7);
    });

    it('filtre sur NOT adminId = ANY(read_by)', async () => {
      const qb = makeQb();
      mockNotificationsRepo.createQueryBuilder.mockReturnValue(qb);

      await service.countUnread('admin-uuid');

      expect(qb.where).toHaveBeenCalledWith(
        expect.stringContaining('NOT'),
        expect.objectContaining({ adminId: 'admin-uuid' }),
      );
    });
  });

  // ── findUnreadForAdmin() ───────────────────────────────────────────────────

  describe('findUnreadForAdmin()', () => {
    it('retourne les notifications non lues triées par date décroissante', async () => {
      const notifs = [makeNotification(), makeNotification({ id: 'notif-2' })];
      const qb = makeQb({ getMany: jest.fn().mockResolvedValue(notifs) });
      mockNotificationsRepo.createQueryBuilder.mockReturnValue(qb);

      const result = await service.findUnreadForAdmin('admin-uuid');

      expect(result).toEqual(notifs);
      expect(qb.orderBy).toHaveBeenCalledWith(expect.stringContaining('created_at'), 'DESC');
    });
  });
});
