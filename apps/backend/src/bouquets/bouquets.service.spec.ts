import { Test, TestingModule } from '@nestjs/testing';
import {
  BadRequestException,
  ConflictException,
  NotFoundException,
} from '@nestjs/common';
import { getRepositoryToken } from '@nestjs/typeorm';

import { plainToInstance } from 'class-transformer';
import { BouquetsService } from './bouquets.service';
import { UpdateBouquetDto } from './dto/update-bouquet.dto';
import { Bouquet, BouquetStatus } from './entities/bouquet.entity';
import { BouquetComposition } from './entities/bouquet-composition.entity';
import { Product } from '../products/entities/product.entity';
import { Category } from '../categories/entities/category.entity';
import { Color } from '../colors/entities/color.entity';
import { SettingsService } from '../settings/settings.service';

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

/** Ce que le service fait dans une transaction, joué avec un gestionnaire simulé. */
type InTransaction = (manager: object) => Promise<unknown>;

// ── Mocks ──────────────────────────────────────────────────────────────────────

const mockBouquetsRepo = {
  findOne: jest.fn(),
  find: jest.fn(),
  create: jest.fn(),
  save: jest.fn(),
  update: jest.fn(),
  createQueryBuilder: jest.fn(),
  manager: { transaction: jest.fn() },
};

const mockCompositionsRepo = {
  findOne: jest.fn(),
  create: jest.fn(),
  save: jest.fn(),
  remove: jest.fn(),
  createQueryBuilder: jest.fn(),
  // Recalcul du statut après un changement de composition
  manager: { query: jest.fn().mockResolvedValue([]), transaction: jest.fn() },
};

const mockProductsRepo = { findOne: jest.fn() };
const mockCategoriesRepo = { findOne: jest.fn() };
const mockColorsRepo = { find: jest.fn() };

// createQueryBuilder().relation(...).of(...).addAndRemove(...) : la liaison bouquet-couleurs
const relationBuilder = {
  relation: jest.fn().mockReturnThis(),
  of: jest.fn().mockReturnThis(),
  addAndRemove: jest.fn().mockResolvedValue(undefined),
};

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
        { provide: getRepositoryToken(Color), useValue: mockColorsRepo },
        { provide: SettingsService, useValue: { get: jest.fn() } },
      ],
    }).compile();

    service = module.get<BouquetsService>(BouquetsService);

    mockBouquetsRepo.manager.transaction.mockImplementation((cb: InTransaction) => cb({
      create: (_entity: typeof Bouquet, data: object): unknown => mockBouquetsRepo.create(data),
      save: mockBouquetsRepo.save,
      update: async (_entity: typeof Bouquet, id: string, data: object) => { await mockBouquetsRepo.update(id, data); },
      createQueryBuilder: (entity?: typeof BouquetComposition): unknown =>
        entity ? mockCompositionsRepo.createQueryBuilder(entity) : mockBouquetsRepo.createQueryBuilder(),
      query: jest.fn().mockResolvedValue([]),
    }));
    mockCompositionsRepo.manager.transaction.mockImplementation((cb: InTransaction) => cb({
      save: mockCompositionsRepo.save,
      remove: mockCompositionsRepo.remove,
      query: mockCompositionsRepo.manager.query,
    }));
    mockBouquetsRepo.findOne.mockResolvedValue(makeBouquet());
    mockBouquetsRepo.update.mockResolvedValue(undefined);
    mockColorsRepo.find.mockResolvedValue([]);
    relationBuilder.relation.mockReturnThis();
    relationBuilder.of.mockReturnThis();
    relationBuilder.addAndRemove.mockResolvedValue(undefined);
    mockBouquetsRepo.createQueryBuilder.mockReturnValue(relationBuilder);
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

  // ── Couleurs ──────────────────────────────────────────────────────────────

  describe('couleurs', () => {
    const rouge = { id: 'c-rouge', name: 'Rouge', isActive: true };
    const rose = { id: 'c-rose', name: 'Rose', isActive: true };
    const blanc = { id: 'c-blanc', name: 'Blanc', isActive: true };

    beforeEach(() => {
      mockBouquetsRepo.findOne.mockResolvedValue(makeBouquet({ colors: [rouge, rose] as never }));
    });

    it("remplace les couleurs en n'écrivant que la différence", async () => {
      mockColorsRepo.find.mockResolvedValue([rose, blanc]);

      await service.update('bouquet-uuid', { colorIds: ['c-rose', 'c-blanc'] });

      expect(relationBuilder.of).toHaveBeenCalledWith('bouquet-uuid');
      expect(relationBuilder.addAndRemove).toHaveBeenCalledWith(['c-blanc'], ['c-rouge']);
    });

    it("n'écrit rien dans la table du bouquet quand seules les couleurs changent", async () => {
      mockColorsRepo.find.mockResolvedValue([blanc]);

      await service.update('bouquet-uuid', { colorIds: ['c-blanc'] });

      expect(mockBouquetsRepo.update).not.toHaveBeenCalled();
    });

    it('retire toutes les couleurs avec un tableau vide', async () => {
      await service.update('bouquet-uuid', { colorIds: [] });

      expect(relationBuilder.addAndRemove).toHaveBeenCalledWith([], ['c-rouge', 'c-rose']);
    });

    it('laisse les couleurs inchangées quand colorIds est absent', async () => {
      await service.update('bouquet-uuid', { name: 'Nouveau nom' });

      expect(relationBuilder.addAndRemove).not.toHaveBeenCalled();
    });

    it("n'écrit rien si les couleurs sont identiques", async () => {
      mockColorsRepo.find.mockResolvedValue([rouge, rose]);

      await service.update('bouquet-uuid', { colorIds: ['c-rouge', 'c-rose'] });

      expect(relationBuilder.addAndRemove).not.toHaveBeenCalled();
    });

    it('refuse une couleur inconnue, avant toute écriture', async () => {
      mockColorsRepo.find.mockResolvedValue([blanc]);

      await expect(
        service.update('bouquet-uuid', { name: 'x', colorIds: ['c-blanc', 'inconnue'] }),
      ).rejects.toThrow(NotFoundException);
      expect(mockBouquetsRepo.update).not.toHaveBeenCalled();
      expect(relationBuilder.addAndRemove).not.toHaveBeenCalled();
    });

    it('refuse une couleur désactivée', async () => {
      mockColorsRepo.find.mockResolvedValue([{ ...blanc, isActive: false }]);

      await expect(service.update('bouquet-uuid', { colorIds: ['c-blanc'] })).rejects.toThrow(
        BadRequestException,
      );
    });

    it('create() lie les couleurs au nouveau bouquet', async () => {
      mockCategoriesRepo.findOne.mockResolvedValue({ id: 'cat' });
      mockBouquetsRepo.create.mockImplementation((data: object) => data);
      mockBouquetsRepo.save.mockResolvedValue({ id: 'bouquet-uuid' });
      mockColorsRepo.find.mockResolvedValue([rose, blanc]);

      await service.create({
        categoryId: 'cat',
        name: 'Rose',
        description: 'Une description assez longue',
        colorIds: ['c-rose', 'c-blanc'],
      });

      expect(mockBouquetsRepo.create).toHaveBeenCalledWith(
        expect.objectContaining({ colors: [rose, blanc] }),
      );
      expect(mockBouquetsRepo.create.mock.calls[0][0]).not.toHaveProperty('colorIds');
    });

    it('create() refuse une couleur inconnue sans rien enregistrer', async () => {
      mockCategoriesRepo.findOne.mockResolvedValue({ id: 'cat' });
      mockColorsRepo.find.mockResolvedValue([]);

      await expect(
        service.create({
          categoryId: 'cat',
          name: 'Rose',
          description: 'Une description assez longue',
          colorIds: ['inconnue'],
        }),
      ).rejects.toThrow(NotFoundException);
      expect(mockBouquetsRepo.save).not.toHaveBeenCalled();
    });
  });

  // ── Prix d'origine ────────────────────────────────────────────────────────

  describe("prix d'origine (compareAtPrice)", () => {
    it('update() accepte un prix d\'origine supérieur au prix saisi', async () => {
      mockBouquetsRepo.findOne.mockResolvedValue(makeBouquet({ price: 80 }));

      await service.update('bouquet-uuid', { compareAtPrice: 100 });

      expect(mockBouquetsRepo.update).toHaveBeenCalledWith(
        'bouquet-uuid',
        expect.objectContaining({ compareAtPrice: 100 }),
      );
    });

    it('update() refuse un prix d\'origine inférieur ou égal au prix', async () => {
      mockBouquetsRepo.findOne.mockResolvedValue(makeBouquet({ price: 80 }));

      await expect(
        service.update('bouquet-uuid', { compareAtPrice: 80 }),
      ).rejects.toThrow(BadRequestException);
      await expect(
        service.update('bouquet-uuid', { compareAtPrice: 50 }),
      ).rejects.toThrow(BadRequestException);
      expect(mockBouquetsRepo.update).not.toHaveBeenCalled();
    });

    it('update() refuse un prix d\'origine quand le prix est calculé', async () => {
      mockBouquetsRepo.findOne.mockResolvedValue(makeBouquet({ price: undefined }));

      await expect(
        service.update('bouquet-uuid', { compareAtPrice: 100 }),
      ).rejects.toThrow(BadRequestException);
    });

    it('update() compare à un prix décimal reçu en chaîne', async () => {
      mockBouquetsRepo.findOne.mockResolvedValue(
        makeBouquet({ price: '80.00' as unknown as number }),
      );

      await expect(
        service.update('bouquet-uuid', { compareAtPrice: 79 }),
      ).rejects.toThrow(BadRequestException);
    });

    it('update() refuse de baisser le prix sous le prix d\'origine existant', async () => {
      mockBouquetsRepo.findOne.mockResolvedValue(
        makeBouquet({ price: 80, compareAtPrice: 100 }),
      );

      await expect(
        service.update('bouquet-uuid', { price: 120 }),
      ).rejects.toThrow(BadRequestException);
    });

    it('update() refuse de retirer le prix d\'un bouquet qui porte un prix d\'origine', async () => {
      mockBouquetsRepo.findOne.mockResolvedValue(
        makeBouquet({ price: 80, compareAtPrice: 100 }),
      );

      await expect(
        service.update('bouquet-uuid', { price: null as unknown as undefined }),
      ).rejects.toThrow(BadRequestException);
    });

    it('update() retire le prix d\'origine avec null', async () => {
      mockBouquetsRepo.findOne.mockResolvedValue(
        makeBouquet({ price: 80, compareAtPrice: 100 }),
      );

      await service.update('bouquet-uuid', { compareAtPrice: null });

      expect(mockBouquetsRepo.update).toHaveBeenCalledWith(
        'bouquet-uuid',
        expect.objectContaining({ compareAtPrice: null }),
      );
    });

    it('update() ne touche pas à la promotion quand elle n\'est pas envoyée', async () => {
      mockBouquetsRepo.findOne.mockResolvedValue(
        makeBouquet({ price: 80, compareAtPrice: 100 }),
      );

      await service.update('bouquet-uuid', { name: 'Autre nom' });

      expect(mockBouquetsRepo.update).toHaveBeenCalled();
    });

    // Une requête réelle arrive en instance du DTO, dont les champs non envoyés
    // existent à undefined : le repli sur le bouquet existant doit tenir.
    it('update() complète une instance du DTO avec le prix existant', async () => {
      mockBouquetsRepo.findOne.mockResolvedValue(makeBouquet({ price: 80 }));

      await service.update(
        'bouquet-uuid',
        plainToInstance(UpdateBouquetDto, { compareAtPrice: 100 }),
      );

      expect(mockBouquetsRepo.update).toHaveBeenCalledWith(
        'bouquet-uuid',
        expect.objectContaining({ compareAtPrice: 100 }),
      );
    });

    it('update() compare une instance du DTO au prix d\'origine existant', async () => {
      mockBouquetsRepo.findOne.mockResolvedValue(
        makeBouquet({ price: 80, compareAtPrice: 100 }),
      );

      await expect(
        service.update(
          'bouquet-uuid',
          plainToInstance(UpdateBouquetDto, { price: 120 }),
        ),
      ).rejects.toThrow(BadRequestException);
      expect(mockBouquetsRepo.update).not.toHaveBeenCalled();
    });

    it('create() refuse un prix d\'origine sans prix saisi', async () => {
      await expect(
        service.create({
          categoryId: 'cat',
          name: 'Rose',
          description: 'Une description assez longue',
          compareAtPrice: 100,
        }),
      ).rejects.toThrow(BadRequestException);
      expect(mockBouquetsRepo.save).not.toHaveBeenCalled();
    });

    it('create() refuse un prix d\'origine inférieur au prix', async () => {
      await expect(
        service.create({
          categoryId: 'cat',
          name: 'Rose',
          description: 'Une description assez longue',
          price: 90,
          compareAtPrice: 60,
        }),
      ).rejects.toThrow(BadRequestException);
      expect(mockBouquetsRepo.save).not.toHaveBeenCalled();
    });
  });

  // ── remove() ──────────────────────────────────────────────────────────────

  describe('remove()', () => {
    it('retire le bouquet de la vente et des coups de cœur', async () => {
      await service.remove('bouquet-uuid');

      expect(mockBouquetsRepo.update).toHaveBeenCalledWith('bouquet-uuid', {
        isFeatured: false,
        status: BouquetStatus.RETIRED,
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
      expect(mockCompositionsRepo.manager.query.mock.calls[0][1]).toEqual([[], ['bouquet-uuid']]);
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
      expect(mockCompositionsRepo.manager.query.mock.calls[0][1]).toEqual([[], ['bouquet-uuid']]);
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
