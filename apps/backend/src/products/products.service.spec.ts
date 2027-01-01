import { Test, TestingModule } from '@nestjs/testing';
import { BadRequestException, NotFoundException } from '@nestjs/common';
import { getRepositoryToken } from '@nestjs/typeorm';
import { DataSource, In } from 'typeorm';

import { ProductsService } from './products.service';
import { StockService } from '../stock/stock.service';
import { Product } from './entities/product.entity';
import { StockMovement } from './entities/stock-movements/stock-movements.entity';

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

const mockDataSource = {
  query: jest.fn(),
  manager: { getRepository: () => ({ findOneBy: () => Promise.resolve(null) }) },
  transaction: jest.fn(),
};

// ── Suite ─────────────────────────────────────────────────────────────────────

describe('ProductsService', () => {
  let service: ProductsService;

  beforeEach(async () => {
    jest.clearAllMocks();

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        ProductsService,
        StockService,
        { provide: getRepositoryToken(Product), useValue: mockProductsRepo },
        { provide: getRepositoryToken(StockMovement), useValue: mockStockMovementsRepo },
        { provide: DataSource, useValue: mockDataSource },
      ],
    }).compile();

    service = module.get<ProductsService>(ProductsService);
  });

  // ── findOne() ─────────────────────────────────────────────────────────────

  describe('findOne()', () => {
    it('lit le produit en base', async () => {
      const product = makeProduct();
      mockProductsRepo.findOne.mockResolvedValue(product);

      const result = await service.findOne('prod-uuid');

      expect(result).toEqual(product);
    });

    it('lève NotFoundException si le produit est introuvable', async () => {
      mockProductsRepo.findOne.mockResolvedValue(null);

      await expect(service.findOne('bad-uuid')).rejects.toThrow(NotFoundException);
    });
  });

  // ── findAll() ─────────────────────────────────────────────────────────────

  describe('findAll()', () => {
    it('construit la query et renvoie la page', async () => {
      const products = [makeProduct()];
      const qb = makeQb({ getManyAndCount: jest.fn().mockResolvedValue([products, 1]) });
      mockProductsRepo.createQueryBuilder.mockReturnValue(qb);

      const result = await service.findAll({ page: 1, limit: 5 });

      expect(result.data).toEqual(products);
      expect(result.total).toBe(1);
    });

    it('applique le filtre search sur name et description', async () => {
      const qb = makeQb();
      mockProductsRepo.createQueryBuilder.mockReturnValue(qb);

      await service.findAll({ search: 'rose' });

      expect(qb.andWhere).toHaveBeenCalledWith(
        expect.stringContaining('ILIKE'),
        expect.objectContaining({ search: '%rose%' }),
      );
    });

    it('applique les filtres minPrice et maxPrice', async () => {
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
      const qb = makeQb({ getManyAndCount: jest.fn().mockResolvedValue([[], 23]) });
      mockProductsRepo.createQueryBuilder.mockReturnValue(qb);

      const result = await service.findAll({ page: 1, limit: 5 });

      expect(result.totalPages).toBe(5); // ceil(23/5)
    });
  });

  // ── create() ──────────────────────────────────────────────────────────────

  describe('create()', () => {
    const dto = { name: 'Rose', price: 5, stockQuantity: 50, maxStock: 100, unit: 'PIECE' as const, isAvailable: true };
    const save = jest.fn();
    const query = jest.fn();
    beforeEach(() => {
      query.mockReset();
      save.mockReset().mockImplementation((entity, entry) =>
        Promise.resolve(entity === StockMovement ? entry : entity),
      );
      mockProductsRepo.manager.transaction.mockImplementation(
        cb => cb({
          create: (_entity: typeof Product, values: unknown) => values,
          save,
          query,
          getRepository: mockDataSource.manager.getRepository,
        }),
      );
    });

    it('crée le produit et enregistre un mouvement de stock IN', async () => {
      await service.create(dto);

      expect(save).toHaveBeenCalledWith(
        StockMovement,
        expect.objectContaining({
          movementType: 'IN',
          quantity: 50,
          previousQuantity: 0,
          newQuantity: 50,
        }),
      );
    });

    it('vérifie l’unité sous verrou, dans la transaction qui crée le produit', async () => {
      await service.create(dto);

      expect(query).toHaveBeenCalledWith(expect.stringContaining('lock_shared'), ['catalog.units']);
      expect(query.mock.invocationCallOrder[0]).toBeLessThan(save.mock.invocationCallOrder[0]);
    });

    it('refuse une unité absente de la liste', async () => {
      await expect(service.create({ ...dto, unit: 'Carton' })).rejects.toThrow('Unité inconnue');
      expect(save).not.toHaveBeenCalled();
    });

    it('ne crée pas de mouvement de stock si stockQuantity = 0', async () => {
      await service.create({ ...dto, stockQuantity: 0 });
      expect(save).toHaveBeenCalledTimes(1);
    });
  });

  // ── update() ──────────────────────────────────────────────────────────────

  describe('update()', () => {
    it('met à jour le produit', async () => {
      const product = makeProduct();
      mockProductsRepo.findOne.mockResolvedValue(product);
      const manager = { update: jest.fn().mockResolvedValue(undefined) };
      mockProductsRepo.manager.transaction.mockImplementation(
        (cb: (m: typeof manager) => Promise<unknown>) => cb(manager),
      );

      await service.update('prod-uuid', { name: 'Nouveau nom' });

      expect(manager.update).toHaveBeenCalledWith(Product, 'prod-uuid', { name: 'Nouveau nom' });
    });

    it('change d’unité sous verrou, dans la même transaction', async () => {
      mockProductsRepo.findOne.mockResolvedValue(makeProduct());
      const manager = {
        query: jest.fn(),
        update: jest.fn(),
        getRepository: mockDataSource.manager.getRepository,
      };
      mockProductsRepo.manager.transaction.mockImplementation(
        (cb: (m: typeof manager) => unknown) => cb(manager),
      );

      await service.update('prod-uuid', { unit: 'TIGE' });

      expect(manager.query).toHaveBeenCalledWith(expect.stringContaining('lock_shared'), ['catalog.units']);
      expect(manager.update).toHaveBeenCalledWith(Product, 'prod-uuid', { unit: 'TIGE' });
      expect(mockProductsRepo.update).not.toHaveBeenCalled();
    });

    it('lève NotFoundException si le produit est introuvable', async () => {
      mockProductsRepo.findOne.mockResolvedValue(null);

      await expect(service.update('bad-uuid', { name: 'x' })).rejects.toThrow(NotFoundException);
      expect(mockProductsRepo.update).not.toHaveBeenCalled();
    });
  });

  // ── remove() ──────────────────────────────────────────────────────────────

  describe('remove()', () => {
    it('effectue un soft delete (isAvailable = false) sans supprimer la ligne', async () => {
      mockProductsRepo.findOne.mockResolvedValue(makeProduct());
      mockProductsRepo.update.mockResolvedValue(undefined);

      await service.remove('prod-uuid');

      expect(mockProductsRepo.update).toHaveBeenCalledWith('prod-uuid', { isAvailable: false });
    });

    it('lève NotFoundException si le produit est introuvable', async () => {
      mockProductsRepo.findOne.mockResolvedValue(null);

      await expect(service.remove('bad-uuid')).rejects.toThrow(NotFoundException);
    });
  });

  // ── updateStock() ─────────────────────────────────────────────────────────

  describe('updateStock()', () => {
    const ADMIN_ID = 'admin-uuid';

    beforeEach(() => {
      mockProductsRepo.findOne.mockResolvedValue(makeProduct({ stockQuantity: 100 }));
      // Stock au-dessus du seuil : la remise en vente des bouquets est vérifiée, sans bouquet éligible
      mockDataSource.query.mockResolvedValue([]);

      const mockTxManager = {
        findOne: mockProductsRepo.findOne,
        update: jest.fn().mockResolvedValue(undefined),
        save: jest.fn().mockResolvedValue({}),
        query: mockDataSource.query,
      };
      mockProductsRepo.manager.transaction.mockImplementation(
        (cb: (m: typeof mockTxManager) => Promise<unknown>) => cb(mockTxManager),
      );
    });

    it('opération SET: fixe le stock à la valeur exacte', async () => {
      await service.updateStock('prod-uuid', { quantity: 50, operation: 'SET' }, ADMIN_ID);

      const txCb = mockProductsRepo.manager.transaction.mock.calls[0][0];
      const mockManager = { findOne: mockProductsRepo.findOne, update: jest.fn(), save: jest.fn(), query: jest.fn().mockResolvedValue([]) };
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
      const mockManager = { findOne: mockProductsRepo.findOne, update: jest.fn(), save: jest.fn(), query: jest.fn().mockResolvedValue([]) };
      await txCb(mockManager);

      expect(mockManager.update).toHaveBeenCalledWith(Product, 'prod-uuid', { stockQuantity: 120 });
    });

    it('opération SUBTRACT: réduit le stock', async () => {
      await service.updateStock('prod-uuid', { quantity: 30, operation: 'SUBTRACT' }, ADMIN_ID);

      const txCb = mockProductsRepo.manager.transaction.mock.calls[0][0];
      const mockManager = { findOne: mockProductsRepo.findOne, update: jest.fn(), save: jest.fn(), query: jest.fn().mockResolvedValue([]) };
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
        findOne: mockProductsRepo.findOne,
        update: jest.fn(),
        save: jest.fn().mockImplementation((_, data) => movements.push(data)),
        query: mockDataSource.query,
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

    it('vérifie le maximum à partir du stock verrouillé avant de journaliser', async () => {
      mockProductsRepo.findOne.mockResolvedValue(makeProduct({ stockQuantity: 100, maxStock: 110 }));
      await expect(service.updateStock('prod-uuid', { quantity: 20, operation: 'ADD' }, ADMIN_ID))
        .rejects.toThrow('Le stock maximum');
    });

    it('refuse un ajustement saisi avant un réapprovisionnement concurrent', async () => {
      await expect(service.updateStock('prod-uuid', { quantity: 40, operation: 'SET', expectedQuantity: 90 }, ADMIN_ID))
        .rejects.toThrow('Le stock a changé');
    });

    // Le sens du changement de statut se vérifie sur PostgreSQL (orders.postgres.spec)
    describe('statut des bouquets', () => {
      it.each([
        ['un réassort', 2, { quantity: 20, operation: 'ADD' as const }],
        ['une sortie de stock', 8, { quantity: 5, operation: 'SET' as const }],
      ])('est recalculé après %s', async (_, stockQuantity, dto) => {
        mockProductsRepo.findOne.mockResolvedValue(
          makeProduct({ stockQuantity, stockAlertThreshold: 10 }),
        );

        await service.updateStock('prod-uuid', dto, ADMIN_ID);

        // Les bouquets concernés sont pris, puis jugés, dans la transaction du stock
        expect(mockDataSource.query.mock.calls.map((call: unknown[]) => call[1])).toEqual([
          [['prod-uuid'], []], [['prod-uuid'], []],
        ]);
        expect(mockDataSource.query.mock.calls[0][0]).toContain('FOR NO KEY UPDATE');
      });
    });
  });

  // ── Unités ────────────────────────────────────────────────────────────────

  describe('unités', () => {
    let stored: string | undefined;
    const upsert = jest.fn();
    const count = jest.fn();

    beforeEach(() => {
      stored = undefined;
      count.mockResolvedValue(0);
      const manager = {
        query: jest.fn(),
        count,
        getRepository: () => ({ findOneBy: () => Promise.resolve(stored ? { value: stored } : null), upsert }),
      };
      mockDataSource.transaction.mockImplementation((cb: (m: typeof manager) => unknown) => cb(manager));
    });

    it('ajoute une unité à la liste', async () => {
      await expect(service.addUnit('Mètre')).resolves.toContain('Mètre');
      expect(upsert).toHaveBeenCalled();
    });

    it('refuse un doublon à la casse et aux accents près', async () => {
      await expect(service.addUnit('pièce')).rejects.toThrow('existe déjà');
      expect(upsert).not.toHaveBeenCalled();
    });

    it('refuse de retirer une unité utilisée', async () => {
      count.mockResolvedValue(2);
      await expect(service.removeUnit('TIGE')).rejects.toThrow('2 produit(s)');
    });

    it.each([['TIGE', 'stem'], ['BOUQUET', 'bunch']])('compte aussi l’ancien nom de %s', async (unit, legacy) => {
      await service.removeUnit(unit);

      expect(count).toHaveBeenLastCalledWith(Product, {
        where: { unit: In([unit, legacy]) },
      });
    });

    it('garde au moins une unité', async () => {
      stored = '["TIGE"]';
      await expect(service.removeUnit('TIGE')).rejects.toThrow('au moins une');
    });

    it('refuse une liste qui dépasse la colonne', async () => {
      stored = JSON.stringify(Array.from({ length: 12 }, (_, i) => `Unité de mesure ${i}`));
      await expect(service.addUnit('Une unité en trop !!')).rejects.toThrow('pleine');
    });
  });

  // ── getStats() ────────────────────────────────────────────────────────────

  describe('getStats()', () => {
    it('calcule les stats', async () => {
      mockDataSource.query.mockResolvedValue([
        { total_items: '20', low_stock_count: '3', total_value: '1500.00' },
      ]);

      const result = await service.getStats();

      expect(result).toEqual({ totalItems: 20, lowStockCount: 3, totalValue: 1500 });
    });

    it('retourne 0 si la query valeur totale retourne null', async () => {
      mockDataSource.query.mockResolvedValue([
        { total_items: '0', low_stock_count: '0', total_value: null },
      ]);

      const result = await service.getStats();

      expect(result.totalValue).toBe(0);
    });
  });
});
