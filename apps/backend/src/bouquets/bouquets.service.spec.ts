import { Test, TestingModule } from '@nestjs/testing';
import { ConflictException, NotFoundException } from '@nestjs/common';
import { getRepositoryToken } from '@nestjs/typeorm';

import { BouquetsService } from './bouquets.service';
import { Bouquet, BouquetStatus } from './entities/bouquet.entity';
import { BouquetComposition } from './entities/bouquet-composition.entity';
import { Product } from '../products/entities/product.entity';
import { Category } from '../categories/entities/category.entity';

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

// ── Suite ─────────────────────────────────────────────────────────────────────

describe('BouquetsService', () => {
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
      ],
    }).compile();

    service = module.get<BouquetsService>(BouquetsService);

    mockBouquetsRepo.findOne.mockResolvedValue(makeBouquet());
    mockBouquetsRepo.update.mockResolvedValue(undefined);
  });

  // ── findOne() ─────────────────────────────────────────────────────────────

  describe('findOne()', () => {
    it('lit toujours le bouquet en base', async () => {
      await service.findOne('bouquet-uuid');
      await service.findOne('bouquet-uuid');

      expect(mockBouquetsRepo.findOne).toHaveBeenCalledTimes(2);
    });
  });

  // ── update() ──────────────────────────────────────────────────────────────

  describe('update()', () => {
    it('enregistre la mise à jour et relit le bouquet', async () => {
      await service.update('bouquet-uuid', { name: 'Nouveau nom' });

      expect(mockBouquetsRepo.update).toHaveBeenCalledWith(
        'bouquet-uuid',
        expect.objectContaining({ name: 'Nouveau nom' }),
      );
    });

    it('lève NotFoundException si le bouquet est introuvable', async () => {
      mockBouquetsRepo.findOne.mockResolvedValue(null);

      await expect(service.update('bad-id', { name: 'x' })).rejects.toThrow(
        NotFoundException,
      );
      expect(mockBouquetsRepo.update).not.toHaveBeenCalled();
    });

    it('lève NotFoundException si la catégorie cible est introuvable', async () => {
      mockCategoriesRepo.findOne.mockResolvedValue(null);

      await expect(
        service.update('bouquet-uuid', { categoryId: 'bad-cat' }),
      ).rejects.toThrow(NotFoundException);
      expect(mockBouquetsRepo.update).not.toHaveBeenCalled();
    });
  });

  // ── remove() ──────────────────────────────────────────────────────────────

  describe('remove()', () => {
    it('masque le bouquet (out_of_stock, retiré des coups de cœur)', async () => {
      await service.remove('bouquet-uuid');

      expect(mockBouquetsRepo.update).toHaveBeenCalledWith('bouquet-uuid', {
        isFeatured: false,
        status: BouquetStatus.OUT_OF_STOCK,
      });
    });

    it('lève NotFoundException si le bouquet est introuvable', async () => {
      mockBouquetsRepo.findOne.mockResolvedValue(null);

      await expect(service.remove('bad-id')).rejects.toThrow(NotFoundException);
      expect(mockBouquetsRepo.update).not.toHaveBeenCalled();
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

    it('enregistre la composition', async () => {
      await service.addComposition('bouquet-uuid', { productId: 'prod-uuid', quantity: 2 });

      expect(mockCompositionsRepo.save).toHaveBeenCalled();
    });

    it('lève ConflictException si le produit est déjà dans le bouquet', async () => {
      mockCompositionsRepo.findOne.mockResolvedValue({ id: 'existing' });

      await expect(
        service.addComposition('bouquet-uuid', { productId: 'prod-uuid', quantity: 1 }),
      ).rejects.toThrow(ConflictException);
      expect(mockCompositionsRepo.save).not.toHaveBeenCalled();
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

    it('supprime la composition', async () => {
      await service.removeComposition('bouquet-uuid', 'prod-uuid');

      expect(mockCompositionsRepo.remove).toHaveBeenCalled();
    });

    it('lève NotFoundException si la composition est introuvable', async () => {
      mockCompositionsRepo.findOne.mockResolvedValue(null);

      await expect(
        service.removeComposition('bouquet-uuid', 'bad-prod'),
      ).rejects.toThrow(NotFoundException);
      expect(mockCompositionsRepo.remove).not.toHaveBeenCalled();
    });
  });
});
