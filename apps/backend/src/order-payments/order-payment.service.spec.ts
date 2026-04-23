import { Test, TestingModule } from '@nestjs/testing';
import { BadRequestException, NotFoundException } from '@nestjs/common';
import { getRepositoryToken } from '@nestjs/typeorm';
import { DataSource } from 'typeorm';

import { OrderPaymentsService } from './order-payment.service';
import {
  OrderPayment,
  PaymentMethod,
  PaymentType,
} from '../orders/entities/order-payment.entity';
import {
  Order,
  OrderStatus,
  PaymentStatus,
} from '../orders/entities/order.entity';
import { CreateDepositDto } from './dto/order-payments.dto';

// ── Helpers ───────────────────────────────────────────────────────────────────

function makeOrder(overrides: Partial<Order> = {}): Order {
  return {
    id: 'order-uuid',
    orderNumber: 'CMD-001',
    status: OrderStatus.DRAFT,
    paymentStatus: PaymentStatus.PENDING,
    totalAmount: 200,
    finalAmount: 200,
    paidAmount: 0,
    depositAmount: 0,
    discountAmount: 0,
    deliveryPrice: 0,
    ...overrides,
  } as Order;
}

// ── Mocks ──────────────────────────────────────────────────────────────────────

const mockQb = {
  select: jest.fn().mockReturnThis(),
  where: jest.fn().mockReturnThis(),
  getRawOne: jest.fn(),
};

const mockManager = {
  findOne: jest.fn(),
  save: jest.fn(),
  update: jest.fn(),
  create: jest.fn((_, data) => ({ ...data })),
  createQueryBuilder: jest.fn(() => mockQb),
};

const mockDataSource = {
  transaction: jest.fn((cb: (m: typeof mockManager) => Promise<unknown>) =>
    cb(mockManager),
  ),
};

const mockOrdersRepository = { findOne: jest.fn() };
const mockPaymentsRepository = { find: jest.fn() };

// ── Suite ─────────────────────────────────────────────────────────────────────

describe('OrderPaymentsService', () => {
  let service: OrderPaymentsService;

  beforeEach(async () => {
    jest.clearAllMocks();

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        OrderPaymentsService,
        { provide: getRepositoryToken(OrderPayment), useValue: mockPaymentsRepository },
        { provide: getRepositoryToken(Order), useValue: mockOrdersRepository },
        { provide: DataSource, useValue: mockDataSource },
      ],
    }).compile();

    service = module.get<OrderPaymentsService>(OrderPaymentsService);
  });

  // ── recordDeposit ──────────────────────────────────────────────────────────

  describe('recordDeposit()', () => {
    const dto: CreateDepositDto = { amount: 50, notes: 'acompte' };
    const ORDER_ID = 'order-uuid';

    beforeEach(() => {
      mockManager.findOne.mockResolvedValue(makeOrder());
      mockManager.save.mockResolvedValue({ id: 'payment-uuid', amount: 50 });
      mockQb.getRawOne.mockResolvedValue({ total: '50.00' });
      mockManager.update.mockResolvedValue(undefined);
    });

    it('ouvre la transaction AVANT de lire la commande (verrou pessimiste)', async () => {
      await service.recordDeposit(ORDER_ID, dto);

      // La transaction doit être ouverte
      expect(mockDataSource.transaction).toHaveBeenCalledTimes(1);

      // findOne doit être appelé avec le verrou pessimiste DANS la transaction
      expect(mockManager.findOne).toHaveBeenCalledWith(Order, {
        where: { id: ORDER_ID },
        loadEagerRelations: false,
        lock: { mode: 'pessimistic_write' },
      });
    });

    it('le verrou est acquis avant tout autre accès DB (ordre des appels)', async () => {
      const callOrder: string[] = [];
      mockManager.findOne.mockImplementation(async () => {
        callOrder.push('findOne');
        return makeOrder();
      });
      mockManager.save.mockImplementation(async () => {
        callOrder.push('save');
        return { id: 'p', amount: 50 };
      });

      await service.recordDeposit(ORDER_ID, dto);

      expect(callOrder[0]).toBe('findOne'); // verrou acquis en premier
    });

    it('lève NotFoundException si la commande est introuvable', async () => {
      mockManager.findOne.mockResolvedValue(null);

      await expect(service.recordDeposit(ORDER_ID, dto)).rejects.toThrow(
        NotFoundException,
      );
      expect(mockManager.save).not.toHaveBeenCalled();
    });

    it('lève BadRequestException si la commande n\'est pas DRAFT', async () => {
      mockManager.findOne.mockResolvedValue(
        makeOrder({ status: OrderStatus.CONFIRMED }),
      );

      await expect(service.recordDeposit(ORDER_ID, dto)).rejects.toThrow(
        BadRequestException,
      );
      expect(mockManager.save).not.toHaveBeenCalled();
    });

    it('crée le paiement avec type DEPOSIT et méthode CASH', async () => {
      await service.recordDeposit(ORDER_ID, dto);

      expect(mockManager.create).toHaveBeenCalledWith(
        OrderPayment,
        expect.objectContaining({
          paymentType: PaymentType.DEPOSIT,
          paymentMethod: PaymentMethod.CASH,
          paymentStatus: PaymentStatus.PARTIAL,
          amount: dto.amount,
          discountAmount: 0,
        }),
      );
    });

    it('recalcule paidAmount depuis les agrégats DB et met à jour la commande', async () => {
      mockQb.getRawOne.mockResolvedValue({ total: '150.00' });

      await service.recordDeposit(ORDER_ID, dto);

      expect(mockManager.update).toHaveBeenCalledWith(Order, ORDER_ID, {
        depositAmount: 150,
        paidAmount: 150,
      });
    });

    it('utilise 0 si la query agrégat retourne null', async () => {
      mockQb.getRawOne.mockResolvedValue(null);

      await service.recordDeposit(ORDER_ID, dto);

      expect(mockManager.update).toHaveBeenCalledWith(Order, ORDER_ID, {
        depositAmount: 0,
        paidAmount: 0,
      });
    });

    it('retourne l\'objet paiement produit par manager.create', async () => {
      const createdPayment = { id: 'p-uuid', amount: dto.amount };
      mockManager.create.mockReturnValueOnce(createdPayment);

      const result = await service.recordDeposit(ORDER_ID, dto);

      expect(result).toEqual(createdPayment);
    });
  });
});
