import { Test, TestingModule } from '@nestjs/testing';
import { BadRequestException, NotFoundException } from '@nestjs/common';
import { getRepositoryToken } from '@nestjs/typeorm';
import { DataSource } from 'typeorm';

import { PaymentsService } from './payments.service';
import {
  OrderPayment,
  PaymentMethod,
  PaymentType,
} from '../orders/entities/order-payment.entity';
import { Order, OrderSource, OrderStatus } from '../orders/entities/order.entity';
import { PaymentStatus } from '../orders/enums/payment-status.enum';
import { CreateDepositDto, CreateOrderPaymentDto } from './dto/order-payments.dto';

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
  existsBy: jest.fn(),
};

const mockDataSource = {
  transaction: jest.fn((cb: (m: typeof mockManager) => Promise<unknown>) =>
    cb(mockManager),
  ),
};

const mockOrdersRepository = { findOne: jest.fn() };
const mockPaymentsRepository = { find: jest.fn() };

// ── Suite ─────────────────────────────────────────────────────────────────────

describe('PaymentsService', () => {
  let service: PaymentsService;

  beforeEach(async () => {
    jest.clearAllMocks();

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        PaymentsService,
        { provide: getRepositoryToken(OrderPayment), useValue: mockPaymentsRepository },
        { provide: getRepositoryToken(Order), useValue: mockOrdersRepository },
        { provide: DataSource, useValue: mockDataSource },
      ],
    }).compile();

    service = module.get<PaymentsService>(PaymentsService);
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

    it('enregistre le moyen de paiement choisi pour un acompte', async () => {
      await service.recordDeposit(ORDER_ID, { ...dto, paymentMethod: PaymentMethod.CARD });
      expect(mockManager.create).toHaveBeenCalledWith(
        OrderPayment, expect.objectContaining({ paymentMethod: PaymentMethod.CARD }),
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

  // ── recordPayment() ────────────────────────────────────────────────────────

  describe('recordPayment()', () => {
    const ORDER_ID = 'order-uuid';

    const dto: CreateOrderPaymentDto = {
      amount: 100,
      discountAmount: 0,
      paymentMethod: PaymentMethod.CASH,
      paymentStatus: PaymentStatus.PAID,
      notes: 'paiement complet',
    };

    function setupOrder(overrides: Partial<Order> = {}) {
      mockManager.findOne.mockResolvedValue(
        makeOrder({
          status: OrderStatus.CONFIRMED,
          paymentStatus: PaymentStatus.PENDING,
          totalAmount: 200,
          finalAmount: 200,
          paidAmount: 0,
          discountAmount: 0,
          ...overrides,
        }),
      );
    }

    beforeEach(() => {
      setupOrder();
      mockManager.save.mockResolvedValue({ id: 'payment-uuid', amount: 100 });
      // Premier getRawOne: somme des montants — Deuxième: somme des remises paiement
      mockQb.getRawOne
        .mockResolvedValueOnce({ total: '100.00' })  // sum amounts
        .mockResolvedValueOnce({ total: '0.00' });   // sum discounts
      mockManager.update.mockResolvedValue(undefined);
    });

    it('acquiert le verrou pessimiste avant tout autre accès DB', async () => {
      const callOrder: string[] = [];
      mockManager.findOne.mockImplementation(async () => {
        callOrder.push('findOne');
        return makeOrder({ status: OrderStatus.CONFIRMED, finalAmount: 200, paidAmount: 0, discountAmount: 0 });
      });
      mockManager.save.mockImplementation(async () => {
        callOrder.push('save');
        return { id: 'p' };
      });
      mockQb.getRawOne
        .mockResolvedValueOnce({ total: '100.00' })
        .mockResolvedValueOnce({ total: '0.00' });

      await service.recordPayment(ORDER_ID, dto);

      expect(callOrder[0]).toBe('findOne');
    });

    it('appelle findOne avec le verrou pessimistic_write et loadEagerRelations: false', async () => {
      await service.recordPayment(ORDER_ID, dto);

      expect(mockManager.findOne).toHaveBeenCalledWith(Order, {
        where: { id: ORDER_ID },
        loadEagerRelations: false,
        lock: { mode: 'pessimistic_write' },
      });
    });

    it('crée le paiement avec type PAYMENT (jamais DEPOSIT sur cet endpoint)', async () => {
      await service.recordPayment(ORDER_ID, dto);

      expect(mockManager.create).toHaveBeenCalledWith(
        OrderPayment,
        expect.objectContaining({ paymentType: PaymentType.PAYMENT }),
      );
    });

    it('conserve les frais de livraison sur une vente web', async () => {
      setupOrder({ orderSource: OrderSource.APP, createdBy: null, totalAmount: 110, deliveryPrice: 10, finalAmount: 110 });
      await service.recordPayment(ORDER_ID, dto);
      expect(mockManager.update).toHaveBeenCalledWith(Order, ORDER_ID, expect.objectContaining({ finalAmount: 110 }));
    });

    it('met à jour paidAmount et finalAmount depuis les agrégats DB', async () => {
      // Réinitialise la file beforeEach et pose de nouvelles valeurs avec remise de 10
      mockQb.getRawOne.mockReset();
      mockQb.getRawOne
        .mockResolvedValueOnce({ total: '100.00' }) // sum amounts
        .mockResolvedValueOnce({ total: '10.00' }); // sum discounts (remise paiement)

      await service.recordPayment(ORDER_ID, dto);

      // newPaidAmount = 100 - 10 = 90
      // newFinalAmount = order.totalAmount(200) - order.discountAmount(0) - sumDiscounts(10) = 190
      expect(mockManager.update).toHaveBeenCalledWith(Order, ORDER_ID, {
        paidAmount: 90,
        finalAmount: 190,
        paymentStatus: PaymentStatus.PARTIAL,
      });
    });

    it('lève NotFoundException si la commande est introuvable', async () => {
      mockManager.findOne.mockResolvedValue(null);

      await expect(service.recordPayment(ORDER_ID, dto)).rejects.toThrow(NotFoundException);
      expect(mockManager.save).not.toHaveBeenCalled();
    });

    it('lève BadRequestException si la commande est CANCELLED', async () => {
      setupOrder({ status: OrderStatus.CANCELLED });

      await expect(service.recordPayment(ORDER_ID, dto)).rejects.toThrow(BadRequestException);
      expect(mockManager.save).not.toHaveBeenCalled();
    });

    it('lève BadRequestException si la commande est en statut DRAFT (utiliser l\'endpoint acompte)', async () => {
      setupOrder({ status: OrderStatus.DRAFT });

      await expect(service.recordPayment(ORDER_ID, dto)).rejects.toThrow(BadRequestException);
    });

    it('lève BadRequestException si le montant imputé dépasse le solde restant', async () => {
      setupOrder({ finalAmount: 200, paidAmount: 150 }); // solde restant = 50

      await expect(
        service.recordPayment(ORDER_ID, {
          ...dto,
          amount: 100,  // net = 100 > 50
          discountAmount: 0,
        }),
      ).rejects.toThrow(BadRequestException);

      expect(mockManager.save).not.toHaveBeenCalled();
    });

    it('accepte un paiement exactement égal au solde restant sans tolérance', async () => {
      // finalAmount = 200, paidAmount = 150 → solde = 50
      setupOrder({ finalAmount: 200, paidAmount: 150 });
      mockQb.getRawOne
        .mockResolvedValueOnce({ total: '200.00' })
        .mockResolvedValueOnce({ total: '0.00' });

      await expect(
        service.recordPayment(ORDER_ID, { ...dto, amount: 50, discountAmount: 0 }),
      ).resolves.not.toThrow();
    });

    it('refuse un centime de trop, même avec une remise', async () => {
      setupOrder({ finalAmount: 200, paidAmount: 150 });
      await expect(service.recordPayment(ORDER_ID, { ...dto, amount: 50.01, discountAmount: 10 })).rejects.toThrow(BadRequestException);
      expect(mockManager.save).not.toHaveBeenCalled();
    });

    it('ne laisse pas la remise d’un encaissement entamer la livraison', async () => {
      // 30 TND d'articles après les remises précédentes, et 7 TND de livraison
      setupOrder({ totalAmount: 37, finalAmount: 37, deliveryPrice: 7 });

      await expect(service.recordPayment(ORDER_ID, { ...dto, amount: 37, discountAmount: 30.01 }))
        .rejects.toThrow('dépasse le montant des articles');
      expect(mockManager.save).not.toHaveBeenCalled();
      await expect(service.recordPayment(ORDER_ID, { ...dto, amount: 37, discountAmount: 30 }))
        .resolves.toBeDefined();
    });

    it('retourne le paiement créé', async () => {
      const createdPayment = { id: 'pay-uuid', amount: 100 };
      mockManager.create.mockReturnValueOnce(createdPayment);
      mockManager.save.mockResolvedValueOnce(createdPayment);

      const result = await service.recordPayment(ORDER_ID, dto);

      expect(result).toEqual(createdPayment);
    });
  });
});
