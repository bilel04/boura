import { Test, TestingModule } from '@nestjs/testing';
import { getRepositoryToken } from '@nestjs/typeorm';

import { NotificationsService } from './notifications.service';
import {
  Notification,
  NotificationType,
} from './entities/notification.entity';
import { NotificationsGateway } from './notifications.gateway';
import { DataSource } from 'typeorm';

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

const mockDataSource = {
  transaction: jest.fn(),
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
        { provide: DataSource, useValue: mockDataSource },
      ],
    }).compile();

    service = module.get<NotificationsService>(NotificationsService);

    // Setup par défaut : persist réussit
    const savedNotif = makeNotification();
    mockNotificationsRepo.create.mockReturnValue(savedNotif);
    mockNotificationsRepo.save.mockResolvedValue(savedNotif);
  });

  // ── transaction() ──────────────────────────────────────────────────────────

  describe('transaction()', () => {
    const payload = { productId: 'p', productName: 'Rose', currentStock: 1, threshold: 5 };
    const repository = {
      create: jest.fn((data: unknown) => data),
      save: jest.fn((data: object) => Promise.resolve({ id: 'notif-uuid', ...data })),
    };

    beforeEach(() => {
      mockGateway.broadcastToAdmins.mockResolvedValue(undefined);
      mockDataSource.transaction.mockImplementation((work: (manager: unknown) => Promise<unknown>) =>
        work({ getRepository: () => repository }),
      );
    });

    it('enregistre l’alerte, puis la diffuse une fois la transaction terminée', async () => {
      const result = await service.transaction(async (_, notify) => {
        await notify(NotificationType.LOW_STOCK, payload);
        expect(mockGateway.broadcastToAdmins).not.toHaveBeenCalled();
        return 'ok';
      });

      expect(result).toBe('ok');
      expect(repository.save).toHaveBeenCalledWith(
        expect.objectContaining({ type: NotificationType.LOW_STOCK, payload, readBy: [] }),
      );
      expect(mockGateway.broadcastToAdmins).toHaveBeenCalledWith(
        'notification:new',
        expect.objectContaining({ id: 'notif-uuid' }),
      );
    });

    it('ne diffuse rien quand la transaction échoue', async () => {
      await expect(
        service.transaction(async (_, notify) => {
          await notify(NotificationType.LOW_STOCK, payload);
          throw new Error('échec');
        }),
      ).rejects.toThrow('échec');

      expect(mockGateway.broadcastToAdmins).not.toHaveBeenCalled();
    });

    it('n’échoue pas quand la diffusion échoue', async () => {
      mockGateway.broadcastToAdmins.mockRejectedValue(new Error('socket'));

      await expect(
        service.transaction((_, notify) => notify(NotificationType.LOW_STOCK, payload)),
      ).resolves.toBeUndefined();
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
