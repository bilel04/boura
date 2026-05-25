import { Test, TestingModule } from '@nestjs/testing';
import { BadRequestException, NotFoundException } from '@nestjs/common';
import { getRepositoryToken } from '@nestjs/typeorm';

import { ProductsService } from './products.service';
import { Product } from './entities/product.entity';
import { StockMovement } from './entities/stock-movements/stock-movements.entity';
import { RedisService } from '../redis/redis.service';

// ── Helpers ───────────────────────────────────────────────────────────────────

function makeProduct(overrides: Partial<Product> = {}): Product {
  return {
    id: 'prod-uuid',
    name: 'Rose Rouge',
    description: 'Belle rose rouge',
    price: 5.0,
    stockQuantity: 100,
    stockAlertThreshold: 10,
    unit: 'piece',
    images: [],
    isAvailable: true,
    createdAt: new Date('2025-01-01'),
    updatedAt: new Date('2025-01-01'),
    ...overrides,
  } as Product;
}

// ── QueryBuilder mock ─────────────────────────────────────────────────────────

function makeQb(overrides: Partial<Record<string, jest.Mock>> = {}) {
  const qb: Record<string, jest.Mock> = {
    andWhere: jest.fn().mockReturnThis(),
    where: jest.fn().mockReturnThis(),
    orderBy: jest.fn().mockReturnThis(),
    addOrderBy: jest.fn().mockReturnThis(),
    skip: jest.fn().mockReturnThis(),
    take: jest.fn().mockReturnThis(),
    select: jest.fn().mockReturnThis(),
    getManyAndCount: jest.fn().mockResolvedValue([[], 0]),
    getMany: jest.fn().mockResolvedValue([]),
    getCount: jest.fn().mockResolvedValue(0),
    getRawOne: jest.fn().mockResolvedValue({ totalValue: '0' }),
    ...overrides,
  };
  return qb;
}

// ── Mocks ─────────────────────────────────────────────────────────────────────

const mockProductsRepo = {
  findOne: jest.fn(),
  find: jest.fn(),
  create: jest.fn(),
  save: jest.fn(),
  update: jest.fn(),
  count: jest.fn(),
  createQueryBuilder: jest.fn(),
  manager: { transaction: jest.fn() },
};

const mockStockMovementsRepo = {
  save: jest.fn(),
  find: jest.fn(),
};

const mockRedisService = {
  get: jest.fn().mockResolvedValue(null),
  set: jest.fn().mockResolvedValue(undefined),
  del: jest.fn().mockResolvedValue(undefined),
};

// ── Suite ─────────────────────────────────────────────────────────────────────

describe('ProductsService', () => {
  let service: ProductsService;

  beforeEach(async () => {
    jest.clearAllMocks();

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        ProductsService,
        { provide: getRepositoryToken(Product), useValue: mockProductsRepo },
        { provide: getRepositoryToken(StockMovement), useValue: mockStockMovementsRepo },
        { provide: RedisService, useValue: mockRedisService },
      ],
    }).compile();

    service = module.get<ProductsService>(ProductsService);
  });

  // ── findOne() ─────────────────────────────────────────────────────────────

  describe('findOne()', () => {
    it('retourne le produit depuis le cache si disponible', async () => {
      const cached = makeProduct();
      mockRedisService.get.mockResolvedValue(cached);

      const result = await service.findOne('prod-uuid');

      expect(result).toEqual(cached);
      expect(mockProductsRepo.findOne).not.toHaveBeenCalled();
    });

    it('interroge la DB et met en cache si cache miss', async () => {
      mockRedisService.get.mockResolvedValue(null);
      const product = makeProduct();
      mockProductsRepo.findOne.mockResolvedValue(product);

      const result = await service.findOne('prod-uuid');

      expect(result).toEqual(product);
      expect(mockRedisService.set).toHaveBeenCalledWith('product:prod-uuid', product, 600);
    });

    it('lève NotFoundException si le produit est introuvable', async () => {
      mockRedisService.get.mockResolvedValue(null);
      mockProductsRepo.findOne.mockResolvedValue(null);

      await expect(service.findOne('bad-uuid')).rejects.toThrow(NotFoundException);
    });
  });

  // ── findAll() ─────────────────────────────────────────────────────────────

  describe('findAll()', () => {
    it('retourne le résultat depuis le cache si disponible', async () => {
      const cached = { data: [makeProduct()], total: 1, page: 1, limit: 5, totalPages: 1 };
      mockRedisService.get.mockResolvedValue(cached);

      const result = await service.findAll({ page: 1, limit: 5 });

      expect(result).toEqual(cached);
      expect(mockProductsRepo.createQueryBuilder).not.toHaveBeenCalled();
    });

    it('construit la query et met en cache sur cache miss', async () => {
      mockRedisService.get.mockResolvedValue(null);
      const products = [makeProduct()];
      const qb = makeQb({ getManyAndCount: jest.fn().mockResolvedValue([products, 1]) });
      mockProductsRepo.createQueryBuilder.mockReturnValue(qb);

      const result = await service.findAll({ page: 1, limit: 5 });

      expect(result.data).toEqual(products);
      expect(result.total).toBe(1);
      expect(mockRedisService.set).toHaveBeenCalledWith(
        expect.stringContaining('products:list:'),
        expect.objectContaining({ data: products }),
        300,
      );
    });

    it('applique le filtre search sur name et description', async () => {
      mockRedisService.get.mockResolvedValue(null);
      const qb = makeQb();
      mockProductsRepo.createQueryBuilder.mockReturnValue(qb);

      await service.findAll({ search: 'rose' });

      expect(qb.andWhere).toHaveBeenCalledWith(
        expect.stringContaining('ILIKE'),
        expect.objectContaining({ search: '%rose%' }),
      );
    });

    it('applique les filtres minPrice et maxPrice', async () => {
      mockRedisService.get.mockResolvedValue(null);
      const qb = makeQb();
      mockProductsRepo.createQueryBuilder.mockReturnValue(qb);

      await service.findAll({ minPrice: 5, maxPrice: 20 });

      expect(qb.andWhere).toHaveBeenCalledWith(
        expect.stringContaining('>= :minPrice'),
        { minPrice: 5 },
      );
      expect(qb.andWhere).toHaveBeenCalledWith(
        expect.stringContaining('<= :maxPrice'),
        { maxPrice: 20 },
      );
    });

    it('calcule correctement totalPages', async () => {
      mockRedisService.get.mockResolvedValue(null);
      const qb = makeQb({ getManyAndCount: jest.fn().mockResolvedValue([[], 23]) });
      mockProductsRepo.createQueryBuilder.mockReturnValue(qb);

      const result = await service.findAll({ page: 1, limit: 5 });

      expect(result.totalPages).toBe(5); // ceil(23/5)
    });
  });

  // ── create() ──────────────────────────────────────────────────────────────

  describe('create()', () => {
    const dto = { name: 'Rose', price: 5, stockQuantity: 50, unit: 'piece' } as any;

    it('crée le produit et enregistre un mouvement de stock IN', async () => {
      const product = makeProduct({ stockQuantity: 50 });
      mockProductsRepo.create.mockReturnValue(product);
      mockProductsRepo.save.mockResolvedValue(product);
      mockStockMovementsRepo.save.mockResolvedValue({});

      await service.create(dto);

      expect(mockStockMovementsRepo.save).toHaveBeenCalledWith(
        expect.objectContaining({
          movementType: 'IN',
          quantity: 50,
          previousQuantity: 0,
          newQuantity: 50,
        }),
      );
    });

    it('ne crée pas de mouvement de stock si stockQuantity = 0', async () => {
      const product = makeProduct({ stockQuantity: 0 });
      mockProductsRepo.create.mockReturnValue(product);
      mockProductsRepo.save.mockResolvedValue(product);

      await service.create({ ...dto, stockQuantity: 0 });

      expect(mockStockMovementsRepo.save).not.toHaveBeenCalled();
    });

    it('invalide les clés cache admin, low_stock et stats', async () => {
      const product = makeProduct();
      mockProductsRepo.create.mockReturnValue(product);
      mockProductsRepo.save.mockResolvedValue(product);

      await service.create(dto);

      expect(mockRedisService.del).toHaveBeenCalledWith('products:admin');
      expect(mockRedisService.del).toHaveBeenCalledWith('products:low_stock');
      expect(mockRedisService.del).toHaveBeenCalledWith('products:stats');
    });
  });

  // ── update() ──────────────────────────────────────────────────────────────

  describe('update()', () => {
    it('met à jour le produit et invalide le cache individuel', async () => {
      mockRedisService.get.mockResolvedValue(null);
      const product = makeProduct();
      mockProductsRepo.findOne.mockResolvedValue(product);
      mockProductsRepo.update.mockResolvedValue(undefined);

      await service.update('prod-uuid', { name: 'Nouveau nom' });

      expect(mockProductsRepo.update).toHaveBeenCalledWith('prod-uuid', { name: 'Nouveau nom' });
      expect(mockRedisService.del).toHaveBeenCalledWith('product:prod-uuid');
    });

    it('lève NotFoundException si le produit est introuvable', async () => {
      mockRedisService.get.mockResolvedValue(null);
      mockProductsRepo.findOne.mockResolvedValue(null);

      await expect(service.update('bad-uuid', { name: 'x' })).rejects.toThrow(NotFoundException);
      expect(mockProductsRepo.update).not.toHaveBeenCalled();
    });
  });

  // ── remove() ──────────────────────────────────────────────────────────────

  describe('remove()', () => {
    it('effectue un soft delete (isAvailable = false) sans supprimer la ligne', async () => {
      mockRedisService.get.mockResolvedValue(null);
      mockProductsRepo.findOne.mockResolvedValue(makeProduct());
      mockProductsRepo.update.mockResolvedValue(undefined);

      await service.remove('prod-uuid');

      expect(mockProductsRepo.update).toHaveBeenCalledWith('prod-uuid', { isAvailable: false });
    });

    it('lève NotFoundException si le produit est introuvable', async () => {
      mockRedisService.get.mockResolvedValue(null);
      mockProductsRepo.findOne.mockResolvedValue(null);

      await expect(service.remove('bad-uuid')).rejects.toThrow(NotFoundException);
    });

    it('invalide les clés cache après soft delete', async () => {
      mockRedisService.get.mockResolvedValue(null);
      mockProductsRepo.findOne.mockResolvedValue(makeProduct());
      mockProductsRepo.update.mockResolvedValue(undefined);

      await service.remove('prod-uuid');

      expect(mockRedisService.del).toHaveBeenCalledWith('product:prod-uuid');
      expect(mockRedisService.del).toHaveBeenCalledWith('products:admin');
    });
  });

  // ── updateStock() ─────────────────────────────────────────────────────────

  describe('updateStock()', () => {
    const ADMIN_ID = 'admin-uuid';

    beforeEach(() => {
      mockRedisService.get.mockResolvedValue(null);
      mockProductsRepo.findOne.mockResolvedValue(makeProduct({ stockQuantity: 100 }));

      const mockTxManager = {
        update: jest.fn().mockResolvedValue(undefined),
        save: jest.fn().mockResolvedValue({}),
      };
      mockProductsRepo.manager.transaction.mockImplementation(
        (cb: (m: typeof mockTxManager) => Promise<unknown>) => cb(mockTxManager),
      );
    });

    it('opération SET: fixe le stock à la valeur exacte', async () => {
      await service.updateStock('prod-uuid', { quantity: 50, operation: 'SET' }, ADMIN_ID);

      const txCb = mockProductsRepo.manager.transaction.mock.calls[0][0];
      const mockManager = { update: jest.fn(), save: jest.fn() };
      await txCb(mockManager);

      expect(mockManager.update).toHaveBeenCalledWith(
        Product,
        'prod-uuid',
        { stockQuantity: 50 },
      );
    });

    it('opération ADD: ajoute au stock existant', async () => {
      await service.updateStock('prod-uuid', { quantity: 20, operation: 'ADD' }, ADMIN_ID);

      const txCb = mockProductsRepo.manager.transaction.mock.calls[0][0];
      const mockManager = { update: jest.fn(), save: jest.fn() };
      await txCb(mockManager);

      expect(mockManager.update).toHaveBeenCalledWith(Product, 'prod-uuid', { stockQuantity: 120 });
    });

    it('opération SUBTRACT: réduit le stock', async () => {
      await service.updateStock('prod-uuid', { quantity: 30, operation: 'SUBTRACT' }, ADMIN_ID);

      const txCb = mockProductsRepo.manager.transaction.mock.calls[0][0];
      const mockManager = { update: jest.fn(), save: jest.fn() };
      await txCb(mockManager);

      expect(mockManager.update).toHaveBeenCalledWith(Product, 'prod-uuid', { stockQuantity: 70 });
    });

    it('opération SUBTRACT: lève BadRequestException si stock insuffisant', async () => {
      mockProductsRepo.findOne.mockResolvedValue(makeProduct({ stockQuantity: 5 }));

      await expect(
        service.updateStock('prod-uuid', { quantity: 10, operation: 'SUBTRACT' }, ADMIN_ID),
      ).rejects.toThrow(BadRequestException);
    });

    it('le mouvement de stock est enregistré avec movementType correct', async () => {
      const movements: any[] = [];
      const mockTxManager = {
        update: jest.fn(),
        save: jest.fn().mockImplementation((_, data) => movements.push(data)),
      };
      mockProductsRepo.manager.transaction.mockImplementation(
        (cb: (m: typeof mockTxManager) => Promise<unknown>) => cb(mockTxManager),
      );

      await service.updateStock('prod-uuid', { quantity: 20, operation: 'ADD' }, ADMIN_ID);

      expect(movements[0]).toMatchObject({
        movementType: 'IN',
        quantity: 20,
        previousQuantity: 100,
        newQuantity: 120,
        createdById: ADMIN_ID,
      });
    });
  });

  // ── getStats() ────────────────────────────────────────────────────────────

  describe('getStats()', () => {
    it('retourne le résultat depuis le cache si disponible', async () => {
      const cached = { totalItems: 10, lowStockCount: 2, totalValue: 500 };
      mockRedisService.get.mockResolvedValue(cached);

      const result = await service.getStats();

      expect(result).toEqual(cached);
      expect(mockProductsRepo.count).not.toHaveBeenCalled();
    });

    it('calcule les stats et les met en cache sur cache miss', async () => {
      mockRedisService.get.mockResolvedValue(null);
      const qb = makeQb({
        getCount: jest.fn().mockResolvedValue(3),
        getRawOne: jest.fn().mockResolvedValue({ totalValue: '1500.00' }),
      });
      mockProductsRepo.count.mockResolvedValue(20);
      mockProductsRepo.createQueryBuilder.mockReturnValue(qb);

      const result = await service.getStats();

      expect(result.totalItems).toBe(20);
      expect(result.totalValue).toBe(1500);
      expect(mockRedisService.set).toHaveBeenCalledWith('products:stats', expect.any(Object), 120);
    });

    it('retourne 0 si la query valeur totale retourne null', async () => {
      mockRedisService.get.mockResolvedValue(null);
      const qb = makeQb({ getRawOne: jest.fn().mockResolvedValue(null) });
      mockProductsRepo.count.mockResolvedValue(0);
      mockProductsRepo.createQueryBuilder.mockReturnValue(qb);

      const result = await service.getStats();

      expect(result.totalValue).toBe(0);
    });
  });
});
