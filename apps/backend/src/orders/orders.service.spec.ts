import { Test, TestingModule } from '@nestjs/testing';
import { BadRequestException, NotFoundException } from '@nestjs/common';
import { getRepositoryToken } from '@nestjs/typeorm';
import { EventEmitter2 } from '@nestjs/event-emitter';
import { ConfigService } from '@nestjs/config';
import { DataSource } from 'typeorm';

import { OrdersService } from './orders.service';
import { Order, OrderStatus, OrderSource, DeliveryType } from './entities/order.entity';
import { PaymentStatus } from './enums/payment-status.enum';
import { OrderPayment } from './entities/order-payment.entity';
import { DeliveryZonesService } from '../delivery-zones/delivery-zones.service';
import { EmailService } from '../email/email.service';
import {
  ORDER_CANCELLED_EVENT,
  OrderCancelledEvent,
} from '../notifications/events/order-cancelled.event';
import {
  DRAFT_ORDER_CONFIRMED_EVENT,
  DraftOrderConfirmedEvent,
} from '../notifications/events/order-confirmed.event';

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
    innerJoinAndSelect: jest.fn().mockReturnThis(),
    orderBy: jest.fn().mockReturnThis(),
    addOrderBy: jest.fn().mockReturnThis(),
    skip: jest.fn().mockReturnThis(),
    take: jest.fn().mockReturnThis(),
    where: jest.fn().mockReturnThis(),
    andWhere: jest.fn().mockReturnThis(),
    select: jest.fn().mockReturnThis(),
    getManyAndCount: jest.fn().mockResolvedValue([[], 0]),
    getRawOne: jest.fn().mockResolvedValue({ total: '0' }),
    getMany: jest.fn().mockResolvedValue([]),
    ...overrides,
  };
  return qb;
}

// ── Mocks ─────────────────────────────────────────────────────────────────────

const mockOrdersRepo = {
  findOne: jest.fn(),
  find: jest.fn(),
  count: jest.fn(),
  update: jest.fn(),
  createQueryBuilder: jest.fn(),
};

const mockOrderPaymentsRepo = {
  find: jest.fn(),
  createQueryBuilder: jest.fn(),
};

const mockDeliveryZonesService = {
  calculateDeliveryPrice: jest.fn(),
};

const mockDataSource = {
  transaction: jest.fn(),
};

const mockEventEmitter = {
  emit: jest.fn(),
};

const mockEmailService = {
  sendOrderConfirmation: jest.fn(),
};

const mockConfigService = {
  get: jest.fn(),
};

// ── Suite ─────────────────────────────────────────────────────────────────────

describe('OrdersService', () => {
  let service: OrdersService;

  beforeEach(async () => {
    jest.clearAllMocks();
    mockOrdersRepo.createQueryBuilder.mockReturnValue(
      makeQb({ getOne: mockOrdersRepo.findOne }),
    );

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        OrdersService,
        { provide: getRepositoryToken(Order), useValue: mockOrdersRepo },
        { provide: getRepositoryToken(OrderPayment), useValue: mockOrderPaymentsRepo },
        { provide: DeliveryZonesService, useValue: mockDeliveryZonesService },
        { provide: DataSource, useValue: mockDataSource },
        { provide: EventEmitter2, useValue: mockEventEmitter },
        { provide: EmailService, useValue: mockEmailService },
        { provide: ConfigService, useValue: mockConfigService },
      ],
    }).compile();

    service = module.get<OrdersService>(OrdersService);
  });

  // ── findOne() ──────────────────────────────────────────────────────────────

  describe('findOne()', () => {
    it('retourne la commande avec ses items', async () => {
      const order = makeOrder({ items: [] });
      mockOrdersRepo.findOne.mockResolvedValue(order);

      const result = await service.findOne('order-uuid');

      expect(result).toEqual(order);
      const query = mockOrdersRepo.createQueryBuilder.mock.results[0].value;
      expect(query.addSelect).toHaveBeenCalledWith('order.statusHistory');
      expect(query.leftJoinAndSelect).toHaveBeenCalledWith('order.items', 'items');
      expect(query.where).toHaveBeenCalledWith('order.id = :id', { id: 'order-uuid' });
    });

    it('lève NotFoundException si la commande est introuvable', async () => {
      mockOrdersRepo.findOne.mockResolvedValue(null);

      await expect(service.findOne('bad-uuid')).rejects.toThrow(NotFoundException);
    });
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
      [OrderStatus.READY, OrderStatus.PREPARING],
    ];

    // Les tests PostgreSQL couvrent la déduction réelle et les verrous.
    beforeEach(() => {
      mockDataSource.transaction.mockImplementation(
        (cb: (m: Record<string, jest.Mock>) => Promise<unknown>) =>
          cb({
            findOne: mockOrdersRepo.findOne,
            update: mockOrdersRepo.update,
            find: jest.fn().mockResolvedValue([]),
            count: jest.fn().mockResolvedValue(1),
            query: jest.fn().mockResolvedValue(undefined),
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

    it('émet DRAFT_ORDER_CONFIRMED_EVENT lors de DRAFT → CONFIRMED', async () => {
      mockOrdersRepo.findOne.mockResolvedValue(makeOrder({ status: OrderStatus.DRAFT }));
      mockOrdersRepo.update.mockResolvedValue(undefined);

      await service.updateStatus('order-uuid', { status: OrderStatus.CONFIRMED });

      expect(mockEventEmitter.emit).toHaveBeenCalledWith(
        DRAFT_ORDER_CONFIRMED_EVENT,
        expect.any(DraftOrderConfirmedEvent),
      );
    });

    it('émet DRAFT_ORDER_CONFIRMED_EVENT lors de PENDING → CONFIRMED', async () => {
      mockOrdersRepo.findOne.mockResolvedValue(makeOrder({ status: OrderStatus.PENDING }));
      mockOrdersRepo.update.mockResolvedValue(undefined);

      await service.updateStatus('order-uuid', { status: OrderStatus.CONFIRMED });

      expect(mockEventEmitter.emit).toHaveBeenCalledWith(
        DRAFT_ORDER_CONFIRMED_EVENT,
        expect.any(DraftOrderConfirmedEvent),
      );
    });

    it('émet ORDER_CANCELLED_EVENT lors de PENDING → CANCELLED', async () => {
      mockOrdersRepo.findOne.mockResolvedValue(makeOrder({ status: OrderStatus.PENDING }));
      mockOrdersRepo.update.mockResolvedValue(undefined);

      await service.updateStatus('order-uuid', { status: OrderStatus.CANCELLED });

      expect(mockEventEmitter.emit).toHaveBeenCalledWith(
        ORDER_CANCELLED_EVENT,
        expect.any(OrderCancelledEvent),
      );
    });

    it('n\'émet pas DRAFT_ORDER_CONFIRMED_EVENT pour CONFIRMED → PREPARING', async () => {
      mockOrdersRepo.findOne.mockResolvedValue(makeOrder({ status: OrderStatus.CONFIRMED }));
      mockOrdersRepo.update.mockResolvedValue(undefined);

      await service.updateStatus('order-uuid', { status: OrderStatus.PREPARING });

      expect(mockEventEmitter.emit).not.toHaveBeenCalledWith(
        DRAFT_ORDER_CONFIRMED_EVENT,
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

  // ── getStats() ─────────────────────────────────────────────────────────────

  describe('getDailyPayments()', () => {
    it.each([[110, 110, 0], [0, 0, 0], [110, 90, 20]])(
      'sépare le montant du jour du solde cumulé (%i, %i)',
      async (finalAmount, paidAmount, remainingAmount) => {
        const order = makeOrder({ finalAmount, paidAmount, totalAmount: 110 });
        mockOrderPaymentsRepo.createQueryBuilder.mockReturnValue(makeQb({
          getMany: jest.fn().mockResolvedValue([{
            order, orderId: order.id, amount: 80, paidAt: new Date(),
            paymentType: 'PAYMENT', paymentStatus: 'PAID', discountAmount: 5,
          }]),
        }));
        const result = await service.getDailyPayments('2026-10-01');
        expect(result.totalCollected).toBe(75);
        expect(result.orders[0].paymentHistory[0].amount).toBe(75);
        expect(result.orders[0]).toMatchObject({ finalAmount, remainingAmount });
      },
    );
  });

  describe('getStats()', () => {
    it('calcule les stats', async () => {
      const qb = makeQb({ getRawOne: jest.fn().mockResolvedValue({ total: '350.50' }) });
      mockOrdersRepo.createQueryBuilder.mockReturnValue(qb);
      mockOrdersRepo.count
        .mockResolvedValueOnce(5)   // ordersToday
        .mockResolvedValueOnce(3)   // pending
        .mockResolvedValueOnce(1)   // preparing
        .mockResolvedValueOnce(2);  // ready

      const result = await service.getStats();

      expect(result.today.count).toBe(5);
      expect(result.today.revenue).toBe(350.5);
      expect(result.pending).toBe(3);
      expect(result.preparing).toBe(1);
      expect(result.ready).toBe(2);
    });

    it('retourne revenue = 0 si la raw query retourne null', async () => {
      const qb = makeQb({ getRawOne: jest.fn().mockResolvedValue(null) });
      mockOrdersRepo.createQueryBuilder.mockReturnValue(qb);
      mockOrdersRepo.count.mockResolvedValue(0);

      const result = await service.getStats();

      expect(result.today.revenue).toBe(0);
    });
  });

  // ── findByOrderNumberWithToken() ───────────────────────────────────────────

  describe('findByOrderNumberWithToken()', () => {
    it('retourne la commande si numéro et token correspondent', async () => {
      const order = makeOrder();
      mockOrdersRepo.findOne.mockResolvedValue(order);

      const result = await service.findByOrderNumberWithToken('BOU-001', 'tok');

      // La vue publique ne porte que les champs publiés : les paiements n'en font pas partie
      expect(result).toEqual({ ...order, payments: undefined });
      expect(mockOrdersRepo.findOne).toHaveBeenCalledWith({
        where: { orderNumber: 'BOU-001', verificationToken: 'tok' },
        relations: ['items'],
      });
    });

    it('retourne null si le token ne correspond pas', async () => {
      mockOrdersRepo.findOne.mockResolvedValue(null);

      const result = await service.findByOrderNumberWithToken('BOU-001', 'mauvais-token');

      expect(result).toBeNull();
    });
  });

  // ── findByOrderNumberAndEmail() ────────────────────────────────────────────

  describe('findByOrderNumberAndEmail()', () => {
    it('normalise l\'email (trim + lowercase) avant la requête', async () => {
      mockOrdersRepo.findOne.mockResolvedValue(makeOrder());

      await service.findByOrderNumberAndEmail('BOU-001', '  Jean@Example.com  ');

      expect(mockOrdersRepo.findOne).toHaveBeenCalledWith({
        where: { orderNumber: 'BOU-001', customerEmail: 'jean@example.com' },
        relations: ['items'],
      });
    });
  });
});
