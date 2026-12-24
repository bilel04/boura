import { Test, TestingModule } from '@nestjs/testing';
import { BadRequestException, NotFoundException } from '@nestjs/common';
import { getRepositoryToken } from '@nestjs/typeorm';
import { DataSource } from 'typeorm';

import { OrderLifecycleService } from './order-lifecycle.service';
import { OrderQueriesService } from './order-queries.service';
import { StockService } from '../stock/stock.service';
import { SlotsService } from '../slots/slots.service';
import { SettingsService } from '../settings/settings.service';
import { PaymentsService } from '../payments/payments.service';
import { Order, OrderStatus, OrderSource, DeliveryType } from './entities/order.entity';
import { PaymentStatus } from './enums/payment-status.enum';
import { NotificationType } from '../notifications/entities/notification.entity';
import { NotificationsService } from '../notifications/notifications.service';

// ── Helpers ───────────────────────────────────────────────────────────────────

function makeOrder(overrides: Partial<Order> = {}): Order {
  return {
    id: 'order-uuid',
    orderNumber: 'BOU-20250101-001',
    verificationToken: 'tok',
    customerName: 'Jean Dupont',
    customerEmail: 'jean@example.com',
    customerPhone: '23345678',
    deliveryType: DeliveryType.MAGASIN,
    deliveryDate: new Date('2025-06-01'),
    orderSource: OrderSource.APP,
    deliveryPrice: 0,
    totalAmount: 200,
    finalAmount: 200,
    paidAmount: 0,
    depositAmount: 0,
    discountAmount: 0,
    status: OrderStatus.PENDING,
    paymentStatus: PaymentStatus.PENDING,
    items: [],
    payments: [],
    createdAt: new Date('2025-01-01'),
    updatedAt: new Date('2025-01-01'),
    ...overrides,
  } as Order;
}

// ── QueryBuilder mock ─────────────────────────────────────────────────────────

function makeQb(overrides: Partial<Record<string, jest.Mock>> = {}) {
  const qb: Record<string, jest.Mock> = {
    addSelect: jest.fn().mockReturnThis(),
    leftJoinAndSelect: jest.fn().mockReturnThis(),
    orderBy: jest.fn().mockReturnThis(),
    skip: jest.fn().mockReturnThis(),
    take: jest.fn().mockReturnThis(),
    where: jest.fn().mockReturnThis(),
    andWhere: jest.fn().mockReturnThis(),
    getManyAndCount: jest.fn().mockResolvedValue([[], 0]),
    ...overrides,
  };
  return qb;
}

// ── Mocks ─────────────────────────────────────────────────────────────────────

const mockOrdersRepo = {
  findOne: jest.fn(),
  update: jest.fn(),
  createQueryBuilder: jest.fn(),
};

const mockDataSource = {
  transaction: jest.fn(),
};

const mockNotify = jest.fn();

// La transaction avec alertes s'appuie sur celle, simulée, de chaque test
const mockNotifications = {
  workshopChanged: jest.fn(),
  transaction: jest.fn((work: (manager: unknown, notify: jest.Mock) => Promise<unknown>) =>
    mockDataSource.transaction((manager: unknown) => work(manager, mockNotify)),
  ),
};

// ── Suite ─────────────────────────────────────────────────────────────────────

describe('OrderLifecycleService', () => {
  let service: OrderLifecycleService;

  beforeEach(async () => {
    jest.clearAllMocks();
    mockOrdersRepo.createQueryBuilder.mockReturnValue(
      makeQb({ getOne: mockOrdersRepo.findOne }),
    );

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        OrderLifecycleService,
        OrderQueriesService,
        StockService,
        { provide: SlotsService, useValue: {} },
        { provide: SettingsService, useValue: {} },
        { provide: getRepositoryToken(Order), useValue: mockOrdersRepo },
        { provide: DataSource, useValue: mockDataSource },
        { provide: NotificationsService, useValue: mockNotifications },
        { provide: PaymentsService, useValue: { writeRefund: jest.fn() } },
      ],
    }).compile();

    service = module.get<OrderLifecycleService>(OrderLifecycleService);
  });

  // ── updateStatus() — machine à états ──────────────────────────────────────

  describe('updateStatus() — machine à états', () => {
    // Transitions autorisées
    const ALLOWED: [OrderStatus, OrderStatus][] = [
      [OrderStatus.DRAFT, OrderStatus.CONFIRMED],
      [OrderStatus.DRAFT, OrderStatus.CANCELLED],
      [OrderStatus.PENDING, OrderStatus.CONFIRMED],
      [OrderStatus.PENDING, OrderStatus.CANCELLED],
      [OrderStatus.CONFIRMED, OrderStatus.PREPARING],
      [OrderStatus.CONFIRMED, OrderStatus.CANCELLED],
      [OrderStatus.PREPARING, OrderStatus.READY],
      [OrderStatus.PREPARING, OrderStatus.CANCELLED],
      [OrderStatus.READY, OrderStatus.DELIVERED],
      [OrderStatus.READY, OrderStatus.CANCELLED],
    ];

    // Transitions interdites
    const FORBIDDEN: [OrderStatus, OrderStatus][] = [
      [OrderStatus.DELIVERED, OrderStatus.CANCELLED],
      [OrderStatus.DELIVERED, OrderStatus.PREPARING],
      [OrderStatus.CANCELLED, OrderStatus.CONFIRMED],
      [OrderStatus.CANCELLED, OrderStatus.PENDING],
      [OrderStatus.CONFIRMED, OrderStatus.PENDING],
      [OrderStatus.PREPARING, OrderStatus.PENDING],
      // L'atelier revient d'un pas à la fois
      [OrderStatus.READY, OrderStatus.CONFIRMED],
    ];

    // Les tests PostgreSQL couvrent la déduction réelle et les verrous.
    beforeEach(() => {
      mockDataSource.transaction.mockImplementation(
        (cb: (m: Record<string, jest.Mock>) => Promise<unknown>) =>
          cb({
            findOne: mockOrdersRepo.findOne,
            update: mockOrdersRepo.update,
            find: jest.fn().mockResolvedValue([]),
            delete: jest.fn().mockResolvedValue(undefined),
            count: jest.fn().mockResolvedValue(1),
            query: jest.fn().mockResolvedValue(undefined),
            queryRunner: { isTransactionActive: true } as unknown as jest.Mock,
            insert: jest.fn().mockResolvedValue(undefined),
            create: jest.fn((_: unknown, data: unknown) => data),
          }),
      );
    });

    test.each(ALLOWED)(
      'AUTORISÉE: %s → %s',
      async (from, to) => {
        mockOrdersRepo.findOne.mockResolvedValue(makeOrder({ status: from }));
        mockOrdersRepo.update.mockResolvedValue(undefined);

        await expect(
          // Le choix sur le stock n'est lu que pour une commande déjà préparée
          service.updateStatus('order-uuid', { status: to, stockDisposition: 'RETURN' }),
        ).resolves.not.toThrow();
      },
    );

    test.each(FORBIDDEN)(
      'INTERDITE: %s → %s lève BadRequestException',
      async (from, to) => {
        mockOrdersRepo.findOne.mockResolvedValue(makeOrder({ status: from }));

        await expect(
          service.updateStatus('order-uuid', { status: to }),
        ).rejects.toThrow(BadRequestException);

        expect(mockOrdersRepo.update).not.toHaveBeenCalled();
      },
    );

    it('alerte DRAFT_ORDER_CONFIRMED lors de DRAFT → CONFIRMED', async () => {
      mockOrdersRepo.findOne.mockResolvedValue(makeOrder({ status: OrderStatus.DRAFT }));
      mockOrdersRepo.update.mockResolvedValue(undefined);

      await service.updateStatus('order-uuid', { status: OrderStatus.CONFIRMED });

      expect(mockNotify).toHaveBeenCalledWith(
        NotificationType.DRAFT_ORDER_CONFIRMED,
        expect.objectContaining({ orderId: 'order-uuid' }),
      );
    });

    it('alerte DRAFT_ORDER_CONFIRMED lors de PENDING → CONFIRMED', async () => {
      mockOrdersRepo.findOne.mockResolvedValue(makeOrder({ status: OrderStatus.PENDING }));
      mockOrdersRepo.update.mockResolvedValue(undefined);

      await service.updateStatus('order-uuid', { status: OrderStatus.CONFIRMED });

      expect(mockNotify).toHaveBeenCalledWith(
        NotificationType.DRAFT_ORDER_CONFIRMED,
        expect.objectContaining({ orderId: 'order-uuid' }),
      );
    });

    it('alerte ORDER_CANCELLED lors de PENDING → CANCELLED', async () => {
      mockOrdersRepo.findOne.mockResolvedValue(makeOrder({ status: OrderStatus.PENDING }));
      mockOrdersRepo.update.mockResolvedValue(undefined);

      await service.updateStatus('order-uuid', { status: OrderStatus.CANCELLED });

      expect(mockNotify).toHaveBeenCalledWith(
        NotificationType.ORDER_CANCELLED,
        expect.objectContaining({ orderId: 'order-uuid' }),
      );
    });

    it('n\'alerte pas DRAFT_ORDER_CONFIRMED pour CONFIRMED → PREPARING', async () => {
      mockOrdersRepo.findOne.mockResolvedValue(makeOrder({ status: OrderStatus.CONFIRMED }));
      mockOrdersRepo.update.mockResolvedValue(undefined);

      await service.updateStatus('order-uuid', { status: OrderStatus.PREPARING });

      expect(mockNotify).not.toHaveBeenCalledWith(
        NotificationType.DRAFT_ORDER_CONFIRMED,
        expect.anything(),
      );
    });

    it('lève NotFoundException si la commande est introuvable', async () => {
      mockOrdersRepo.findOne.mockResolvedValue(null);

      await expect(
        service.updateStatus('bad-uuid', { status: OrderStatus.CONFIRMED }),
      ).rejects.toThrow(NotFoundException);
    });
  });

  // ── applyDiscount() ────────────────────────────────────────────────────────

  describe('applyDiscount()', () => {
    beforeEach(() => {
      mockDataSource.transaction.mockImplementation(
        (cb: (manager: Record<string, jest.Mock>) => Promise<unknown>) =>
          cb({ ...mockOrdersRepo, findOneOrFail: mockOrdersRepo.findOne }),
      );
    });
    it('applique la remise et recalcule finalAmount correctement', async () => {
      // totalAmount: 200, deliveryPrice: 10 → max discount = 210
      const order = makeOrder({ totalAmount: 200, deliveryPrice: 10, finalAmount: 210 });
      mockOrdersRepo.findOne.mockResolvedValue(order);
      mockOrdersRepo.update.mockResolvedValue(undefined);

      await service.applyDiscount('order-uuid', { discountAmount: 30 });

      expect(mockOrdersRepo.update).toHaveBeenCalledWith(
        Order,
        'order-uuid',
        expect.objectContaining({ discountAmount: 30, finalAmount: 180 }),
      );
    });

    it('finalAmount ne descend pas en dessous de 0', async () => {
      const order = makeOrder({ totalAmount: 50, finalAmount: 50, deliveryPrice: 0 });
      mockOrdersRepo.findOne.mockResolvedValue(order);
      mockOrdersRepo.update.mockResolvedValue(undefined);

      await service.applyDiscount('order-uuid', { discountAmount: 50 });

      expect(mockOrdersRepo.update).toHaveBeenCalledWith(
        Order,
        'order-uuid',
        expect.objectContaining({ finalAmount: 0 }),
      );
    });

    it('lève BadRequestException si la remise dépasse le montant total', async () => {
      const order = makeOrder({ totalAmount: 100, deliveryPrice: 10, finalAmount: 110 });
      mockOrdersRepo.findOne.mockResolvedValue(order);

      await expect(
        service.applyDiscount('order-uuid', { discountAmount: 200 }),
      ).rejects.toThrow(BadRequestException);

      expect(mockOrdersRepo.update).not.toHaveBeenCalled();
    });

    it('ne descend pas sous l’encaissement et conserve les remises de paiement existantes', async () => {
      mockOrdersRepo.findOne.mockResolvedValue(makeOrder({
        totalAmount: 100, finalAmount: 85, paidAmount: 70, discountAmount: 10,
      }));
      await expect(service.applyDiscount('order-uuid', { discountAmount: 26 })).rejects.toThrow(BadRequestException);
      expect(mockOrdersRepo.update).not.toHaveBeenCalled();
      await service.applyDiscount('order-uuid', { discountAmount: 25 });
      expect(mockOrdersRepo.update).toHaveBeenCalledWith(
        Order,
        'order-uuid', expect.objectContaining({ finalAmount: 70, paymentStatus: PaymentStatus.PAID }),
      );
    });

    it('lève BadRequestException sur une commande CANCELLED', async () => {
      mockOrdersRepo.findOne.mockResolvedValue(makeOrder({ status: OrderStatus.CANCELLED }));

      await expect(
        service.applyDiscount('order-uuid', { discountAmount: 10 }),
      ).rejects.toThrow(BadRequestException);
    });

    it('lève BadRequestException sur une commande DELIVERED', async () => {
      mockOrdersRepo.findOne.mockResolvedValue(makeOrder({ status: OrderStatus.DELIVERED }));

      await expect(
        service.applyDiscount('order-uuid', { discountAmount: 10 }),
      ).rejects.toThrow(BadRequestException);
    });

    it('lève BadRequestException sur une commande déjà payée (PAID)', async () => {
      mockOrdersRepo.findOne.mockResolvedValue(
        makeOrder({ paymentStatus: PaymentStatus.PAID }),
      );

      await expect(
        service.applyDiscount('order-uuid', { discountAmount: 10 }),
      ).rejects.toThrow(BadRequestException);
    });

    it('lève NotFoundException si la commande est introuvable', async () => {
      mockOrdersRepo.findOne.mockResolvedValue(null);

      await expect(
        service.applyDiscount('bad-uuid', { discountAmount: 10 }),
      ).rejects.toThrow(NotFoundException);
    });
  });
});
