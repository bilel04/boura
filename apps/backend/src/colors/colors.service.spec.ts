import { Test } from '@nestjs/testing';
import { ConflictException, NotFoundException } from '@nestjs/common';
import { getRepositoryToken } from '@nestjs/typeorm';
import { ColorsService } from './colors.service';
import { Color } from './entities/color.entity';

const makeColor = (overrides: Partial<Color> = {}): Color =>
  ({
    id: 'c1',
    name: 'Rose',
    slug: 'rose',
    hex: '#F48FB1',
    displayOrder: 1,
    isActive: true,
    ...overrides,
  }) as Color;

// createQueryBuilder(...).select/where/andWhere/getRawOne/getCount, au gré du test
const queryBuilder = {
  select: jest.fn().mockReturnThis(),
  where: jest.fn().mockReturnThis(),
  andWhere: jest.fn().mockReturnThis(),
  getRawOne: jest.fn(),
  getCount: jest.fn(),
};

const repo = {
  find: jest.fn(),
  findOne: jest.fn(),
  create: jest.fn((data: object) => data),
  save: jest.fn((data: object) => Promise.resolve({ id: 'new', ...data })),
  update: jest.fn(),
  query: jest.fn(),
  createQueryBuilder: jest.fn(() => queryBuilder),
};

describe('ColorsService', () => {
  let service: ColorsService;

  beforeEach(async () => {
    jest.clearAllMocks();
    repo.findOne.mockResolvedValue(makeColor());
    repo.update.mockResolvedValue(undefined);
    repo.query.mockResolvedValue([{ count: '0' }]);
    queryBuilder.getCount.mockResolvedValue(0);
    queryBuilder.getRawOne.mockResolvedValue({ maxOrder: 6 });

    const module = await Test.createTestingModule({
      providers: [ColorsService, { provide: getRepositoryToken(Color), useValue: repo }],
    }).compile();

    service = module.get(ColorsService);
  });

  describe('findAllPublic()', () => {
    it("ne renvoie que les couleurs actives, dans l'ordre d'affichage, avec leur hexa", async () => {
      repo.find.mockResolvedValue([makeColor({ id: 'a', name: 'Rouge', slug: 'rouge', hex: '#C62828' })]);

      const result = await service.findAllPublic();

      expect(repo.find).toHaveBeenCalledWith({
        where: { isActive: true },
        order: { displayOrder: 'ASC', name: 'ASC' },
      });
      expect(result).toEqual([{ id: 'a', name: 'Rouge', slug: 'rouge', hex: '#C62828' }]);
    });
  });

  describe('findAll()', () => {
    it('ajoute le nombre de bouquets de chaque couleur, 0 si aucun', async () => {
      repo.find.mockResolvedValue([makeColor({ id: 'a' }), makeColor({ id: 'b' })]);
      repo.query.mockResolvedValue([{ color_id: 'a', count: '3' }]);

      const result = await service.findAll();

      expect(result.map((color) => [color.id, color.bouquetCount])).toEqual([
        ['a', 3],
        ['b', 0],
      ]);
    });
  });

  describe('create()', () => {
    it('génère le slug sans accent, range la couleur en dernier et garde le hexa', async () => {
      const color = await service.create({ name: 'Rose poudré', hex: '#E8C4C4' });

      expect(color).toMatchObject({
        name: 'Rose poudré',
        slug: 'rose-poudre',
        hex: '#E8C4C4',
        displayOrder: 7,
        isActive: true,
      });
    });

    it('respecte un ordre et un statut fournis', async () => {
      const color = await service.create({
        name: 'Bleu',
        hex: '#1E88E5',
        displayOrder: 2,
        isActive: false,
      });

      expect(color).toMatchObject({ displayOrder: 2, isActive: false });
    });

    it('refuse un nom ou un slug déjà pris', async () => {
      queryBuilder.getCount.mockResolvedValue(1);

      await expect(service.create({ name: 'Rose', hex: '#F48FB1' })).rejects.toThrow(ConflictException);
      expect(repo.save).not.toHaveBeenCalled();
    });
  });

  describe('update()', () => {
    it('modifie le nom et le hexa sans toucher au slug', async () => {
      await service.update('c1', { name: 'Rose poudré', hex: '#E8C4C4' });

      expect(repo.update).toHaveBeenCalledWith('c1', { name: 'Rose poudré', hex: '#E8C4C4' });
      expect(repo.update.mock.calls[0][1]).not.toHaveProperty('slug');
    });

    it('refuse un nom déjà pris par une autre couleur', async () => {
      queryBuilder.getCount.mockResolvedValue(1);

      await expect(service.update('c1', { name: 'Rouge' })).rejects.toThrow(ConflictException);
      expect(repo.update).not.toHaveBeenCalled();
    });

    it("ne contrôle pas l'unicité quand le nom ne change pas", async () => {
      await service.update('c1', { name: 'Rose', hex: '#E8C4C4' });

      expect(repo.createQueryBuilder).not.toHaveBeenCalled();
    });

    it('refuse de désactiver une couleur portée par des bouquets', async () => {
      repo.query.mockResolvedValue([{ count: '2' }]);

      await expect(service.update('c1', { isActive: false })).rejects.toThrow(/2 bouquets la portent/);
      expect(repo.update).not.toHaveBeenCalled();
    });

    it('lève NotFoundException pour une couleur inconnue', async () => {
      repo.findOne.mockResolvedValue(null);

      await expect(service.update('x', { hex: '#000000' })).rejects.toThrow(NotFoundException);
    });
  });

  describe('remove()', () => {
    it('désactive une couleur que plus aucun bouquet ne porte', async () => {
      const result = await service.remove('c1');

      expect(repo.update).toHaveBeenCalledWith('c1', { isActive: false });
      expect(result.message).toContain('Rose');
    });

    it('refuse tant qu\'un bouquet la porte, au singulier', async () => {
      repo.query.mockResolvedValue([{ count: '1' }]);

      await expect(service.remove('c1')).rejects.toThrow(/1 bouquet la porte/);
      expect(repo.update).not.toHaveBeenCalled();
    });
  });

  describe('activate()', () => {
    it('réactive une couleur désactivée', async () => {
      repo.findOne.mockResolvedValue(makeColor({ isActive: false }));

      await service.activate('c1');

      expect(repo.update).toHaveBeenCalledWith('c1', { isActive: true });
    });

    it('refuse une couleur déjà active', async () => {
      await expect(service.activate('c1')).rejects.toThrow(ConflictException);
    });
  });
});
