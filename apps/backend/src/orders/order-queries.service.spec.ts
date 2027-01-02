import { Test, TestingModule } from '@nestjs/testing';
import { NotFoundException } from '@nestjs/common';
import { getRepositoryToken } from '@nestjs/typeorm';

import { OrderQueriesService } from './order-queries.service';
import { Order, OrderStatus, OrderSource, DeliveryType } from './entities/order.entity';
import { PaymentStatus } from './enums/payment-status.enum';
import { Shop } from '../common/shop';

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
    addOrderBy: jest.fn().mockReturnThis(),
    skip: jest.fn().mockReturnThis(),
    take: jest.fn().mockReturnThis(),
    where: jest.fn().mockReturnThis(),
    andWhere: jest.fn().mockReturnThis(),
    getManyAndCount: jest.fn().mockResolvedValue([[], 0]),
    ...overrides,
  };
  return qb;
}

const mockOrdersRepo = {
  findOne: jest.fn(),
  createQueryBuilder: jest.fn(),
  manager: { find: jest.fn().mockResolvedValue([]) },
};

// ── Suite ─────────────────────────────────────────────────────────────────────

describe('OrderQueriesService', () => {
  let service: OrderQueriesService;

  beforeEach(async () => {
    jest.clearAllMocks();
    mockOrdersRepo.createQueryBuilder.mockReturnValue(
      makeQb({ getOne: mockOrdersRepo.findOne }),
    );

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        OrderQueriesService,
        { provide: getRepositoryToken(Order), useValue: mockOrdersRepo },
      ],
    }).compile();

    service = module.get<OrderQueriesService>(OrderQueriesService);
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

  // ── findAllPaginated() ─────────────────────────────────────────────────────

  describe('findAllPaginated()', () => {
    it('filtre par magasin', async () => {
      const qb = makeQb();
      mockOrdersRepo.createQueryBuilder.mockReturnValue(qb);

      await service.findAllPaginated({ shop: Shop.HOUMT_SOUK });

      expect(qb.andWhere).toHaveBeenCalledWith('order.shop = :shop', { shop: Shop.HOUMT_SOUK });
    });

    it('ne garde que les livraisons encore à faire', async () => {
      const qb = makeQb();
      mockOrdersRepo.createQueryBuilder.mockReturnValue(qb);

      await service.findAllPaginated({ toDeliver: 'true' });

      expect(qb.andWhere).toHaveBeenCalledWith(
        'order.deliveryType = :type AND order.status IN (:...remaining)',
        { type: DeliveryType.LIVRAISON, remaining: [OrderStatus.CONFIRMED, OrderStatus.PREPARING, OrderStatus.READY] },
      );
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
        where: { orderNumber: 'BOU-001' },
        relations: ['items'],
      });
    });

    it('retourne null si le token ne correspond pas', async () => {
      mockOrdersRepo.findOne.mockResolvedValue(makeOrder());

      const result = await service.findByOrderNumberWithToken('BOU-001', 'mauvais-token');

      expect(result).toBeNull();
    });
  });

  // ── checkByNumberAndEmail() ────────────────────────────────────────────

  describe('checkByNumberAndEmail()', () => {
    it('normalise l\'email (trim + lowercase) avant la requête', async () => {
      mockOrdersRepo.findOne.mockResolvedValue(makeOrder());

      await service.checkByNumberAndEmail('BOU-001', '  Jean@Example.com  ');

      expect(mockOrdersRepo.findOne).toHaveBeenCalledWith({
        where: { orderNumber: 'BOU-001', customerEmail: 'jean@example.com' },
      });
    });
  });
});
