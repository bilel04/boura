import { Test, TestingModule } from '@nestjs/testing';
import { ConflictException, NotFoundException } from '@nestjs/common';
import { getRepositoryToken } from '@nestjs/typeorm';

import { BouquetsService } from './bouquets.service';
import { Bouquet } from './entities/bouquet.entity';
import { BouquetComposition } from './entities/bouquet-composition.entity';
import { Product } from '../products/entities/product.entity';
import { Category } from '../categories/entities/category.entity';
import { RedisService } from 'src/redis/redis.service';

// ── Helpers ───────────────────────────────────────────────────────────────────

function makeBouquet(overrides: Partial<Bouquet> = {}): Bouquet {
  return {
    id: 'bouquet-uuid',
    name: 'Rose Rouge',
    isAvailable: true,
    isFeatured: false,
    compositions: [],
    ...overrides,
  } as unknown as Bouquet;
}

// ── Mocks ──────────────────────────────────────────────────────────────────────

const mockBouquetsRepo = {
  findOne: jest.fn(),
  find: jest.fn(),
  create: jest.fn(),
  save: jest.fn(),
  update: jest.fn(),
};

const mockCompositionsRepo = {
  findOne: jest.fn(),
  create: jest.fn(),
  save: jest.fn(),
  remove: jest.fn(),
};

const mockProductsRepo = { findOne: jest.fn() };
const mockCategoriesRepo = { findOne: jest.fn() };

const mockRedisService = {
  get: jest.fn().mockResolvedValue(null),
  set: jest.fn().mockResolvedValue(undefined),
  del: jest.fn().mockResolvedValue(undefined),
};

// ── Suite ─────────────────────────────────────────────────────────────────────

describe('BouquetsService — cache invalidation', () => {
  let service: BouquetsService;

  beforeEach(async () => {
    jest.clearAllMocks();

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        BouquetsService,
        { provide: getRepositoryToken(Bouquet), useValue: mockBouquetsRepo },
        { provide: getRepositoryToken(BouquetComposition), useValue: mockCompositionsRepo },
        { provide: getRepositoryToken(Product), useValue: mockProductsRepo },
        { provide: getRepositoryToken(Category), useValue: mockCategoriesRepo },
        { provide: RedisService, useValue: mockRedisService },
      ],
    }).compile();

    service = module.get<BouquetsService>(BouquetsService);

    // findOne toujours depuis DB (cache vide) par défaut
    mockBouquetsRepo.findOne.mockResolvedValue(makeBouquet());
    mockBouquetsRepo.update.mockResolvedValue(undefined);
  });

  // ── update() ──────────────────────────────────────────────────────────────

  describe('update()', () => {
    it('invalide bouquet:{id} après la mise à jour', async () => {
      await service.update('bouquet-uuid', { name: 'Nouveau nom' });

      expect(mockRedisService.del).toHaveBeenCalledWith('bouquet:bouquet-uuid');
    });

    it('invalide bouquets:featured après la mise à jour', async () => {
      await service.update('bouquet-uuid', { name: 'Nouveau nom' });

      expect(mockRedisService.del).toHaveBeenCalledWith('bouquets:featured');
    });

    it('invalide le cache AVANT d\'appeler findOne de retour', async () => {
      const callOrder: string[] = [];

      mockRedisService.del.mockImplementation(async () => {
        callOrder.push('del');
      });
      // Le 2e findOne (retour) doit arriver après les del
      mockBouquetsRepo.findOne
        .mockResolvedValueOnce(makeBouquet()) // existence check
        .mockImplementationOnce(async () => {
          callOrder.push('findOne-return');
          return makeBouquet();
        });

      await service.update('bouquet-uuid', { name: 'test' });

      const delIndex = callOrder.indexOf('del');
      const findOneIndex = callOrder.indexOf('findOne-return');
      expect(delIndex).toBeLessThan(findOneIndex);
    });

    it('lève NotFoundException si le bouquet est introuvable', async () => {
      mockBouquetsRepo.findOne.mockResolvedValue(null);

      await expect(service.update('bad-id', { name: 'x' })).rejects.toThrow(
        NotFoundException,
      );
      expect(mockRedisService.del).not.toHaveBeenCalled();
    });

    it('lève NotFoundException si la catégorie cible est introuvable', async () => {
      mockCategoriesRepo.findOne.mockResolvedValue(null);

      await expect(
        service.update('bouquet-uuid', { categoryId: 'bad-cat' }),
      ).rejects.toThrow(NotFoundException);
      expect(mockRedisService.del).not.toHaveBeenCalled();
    });
  });

  // ── remove() ──────────────────────────────────────────────────────────────

  describe('remove()', () => {
    it('invalide bouquet:{id} après soft-delete', async () => {
      await service.remove('bouquet-uuid');

      expect(mockRedisService.del).toHaveBeenCalledWith('bouquet:bouquet-uuid');
    });

    it('invalide bouquets:featured après soft-delete', async () => {
      await service.remove('bouquet-uuid');

      expect(mockRedisService.del).toHaveBeenCalledWith('bouquets:featured');
    });

    it('lève NotFoundException si le bouquet est introuvable', async () => {
      mockBouquetsRepo.findOne.mockResolvedValue(null);

      await expect(service.remove('bad-id')).rejects.toThrow(NotFoundException);
      expect(mockBouquetsRepo.update).not.toHaveBeenCalled();
      expect(mockRedisService.del).not.toHaveBeenCalled();
    });
  });

  // ── addComposition() ──────────────────────────────────────────────────────

  describe('addComposition()', () => {
    beforeEach(() => {
      mockProductsRepo.findOne.mockResolvedValue({ id: 'prod-uuid', name: 'Rose' });
      mockCompositionsRepo.findOne.mockResolvedValue(null);
      mockCompositionsRepo.create.mockReturnValue({ bouquetId: 'bouquet-uuid', productId: 'prod-uuid', quantity: 2 });
      mockCompositionsRepo.save.mockResolvedValue({ id: 'comp-uuid' });
    });

    it('invalide bouquet:{id} après ajout de composition', async () => {
      await service.addComposition('bouquet-uuid', { productId: 'prod-uuid', quantity: 2 });

      expect(mockRedisService.del).toHaveBeenCalledWith('bouquet:bouquet-uuid');
    });

    it('invalide bouquets:featured après ajout de composition', async () => {
      await service.addComposition('bouquet-uuid', { productId: 'prod-uuid', quantity: 2 });

      expect(mockRedisService.del).toHaveBeenCalledWith('bouquets:featured');
    });

    it('lève ConflictException si le produit est déjà dans le bouquet', async () => {
      mockCompositionsRepo.findOne.mockResolvedValue({ id: 'existing' });

      await expect(
        service.addComposition('bouquet-uuid', { productId: 'prod-uuid', quantity: 1 }),
      ).rejects.toThrow(ConflictException);
      expect(mockRedisService.del).not.toHaveBeenCalled();
    });
  });

  // ── removeComposition() ───────────────────────────────────────────────────

  describe('removeComposition()', () => {
    beforeEach(() => {
      mockCompositionsRepo.findOne.mockResolvedValue({
        id: 'comp-uuid',
        bouquetId: 'bouquet-uuid',
        productId: 'prod-uuid',
        product: { name: 'Rose' },
      });
      mockCompositionsRepo.remove.mockResolvedValue(undefined);
    });

    it('invalide bouquet:{id} après suppression de composition', async () => {
      await service.removeComposition('bouquet-uuid', 'prod-uuid');

      expect(mockRedisService.del).toHaveBeenCalledWith('bouquet:bouquet-uuid');
    });

    it('invalide bouquets:featured après suppression de composition', async () => {
      await service.removeComposition('bouquet-uuid', 'prod-uuid');

      expect(mockRedisService.del).toHaveBeenCalledWith('bouquets:featured');
    });

    it('lève NotFoundException si la composition est introuvable', async () => {
      mockCompositionsRepo.findOne.mockResolvedValue(null);

      await expect(
        service.removeComposition('bouquet-uuid', 'bad-prod'),
      ).rejects.toThrow(NotFoundException);
      expect(mockRedisService.del).not.toHaveBeenCalled();
    });
  });
});
