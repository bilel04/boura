import { In } from 'typeorm';
import { Shop } from '../common/shop';
import { Test, TestingModule } from '@nestjs/testing';
import { ConflictException, NotFoundException } from '@nestjs/common';
import { getRepositoryToken } from '@nestjs/typeorm';
import type { EntityManager } from 'typeorm';

import { DeliveryZonesService } from './delivery-zones.service';
import { DeliveryZone } from './entities/delivery-zone.entity';
import { decimalTransformer } from '../common/decimal.transformer';

// ── Helpers ───────────────────────────────────────────────────────────────────

function makeZone(overrides: Partial<DeliveryZone> = {}): DeliveryZone {
  return {
    id: 'zone-uuid',
    name: 'Houmet Souk',
    price: 10,
    description: 'Centre-ville',
    isActive: true,
    createdAt: new Date('2025-01-01'),
    updatedAt: new Date('2025-01-01'),
    ...overrides,
  } as DeliveryZone;
}

// ── Mock ──────────────────────────────────────────────────────────────────────

const mockRepo = {
  find: jest.fn(),
  findOne: jest.fn(),
  create: jest.fn(),
  save: jest.fn(),
  remove: jest.fn(),
  // La boutique de Houmt Souk n'est pas activée
  manager: { findOne: jest.fn().mockResolvedValue(null) },
};

// ── Suite ─────────────────────────────────────────────────────────────────────

describe('DeliveryZonesService', () => {
  let service: DeliveryZonesService;

  beforeEach(async () => {
    jest.clearAllMocks();

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        DeliveryZonesService,
        { provide: getRepositoryToken(DeliveryZone), useValue: mockRepo },
      ],
    }).compile();

    service = module.get<DeliveryZonesService>(DeliveryZonesService);
  });

  // ── findAll() ─────────────────────────────────────────────────────────────

  describe('findAll()', () => {
    it('ne retourne que les zones actives, triées par prix croissant', async () => {
      const zones = [makeZone({ price: 5 }), makeZone({ price: 10 })];
      mockRepo.find.mockResolvedValue(zones);

      const result = await service.findAll();

      expect(mockRepo.find).toHaveBeenCalledWith({
        where: { isActive: true, shop: In([Shop.MIDOUN]) },
        order: { price: 'ASC' },
      });
      expect(result).toEqual(zones);
    });
  });

  // ── findAllIncludingInactive() ─────────────────────────────────────────────

  describe('findAllIncludingInactive()', () => {
    it('retourne toutes les zones sans filtre isActive', async () => {
      const zones = [makeZone(), makeZone({ isActive: false })];
      mockRepo.find.mockResolvedValue(zones);

      await service.findAllIncludingInactive();

      expect(mockRepo.find).toHaveBeenCalledWith({ order: { price: 'ASC' } });
    });
  });

  // ── findOne() ─────────────────────────────────────────────────────────────

  describe('findOne()', () => {
    it('retourne la zone si elle existe', async () => {
      const zone = makeZone();
      mockRepo.findOne.mockResolvedValue(zone);

      const result = await service.findOne('zone-uuid');

      expect(result).toEqual(zone);
    });

    it('lève NotFoundException si la zone est introuvable', async () => {
      mockRepo.findOne.mockResolvedValue(null);

      await expect(service.findOne('bad-uuid')).rejects.toThrow(NotFoundException);
    });
  });

  // ── create() ──────────────────────────────────────────────────────────────

  describe('create()', () => {
    const dto = { name: 'Midoun', price: 15, description: 'Zone est' };

    it('crée la zone si le nom est unique', async () => {
      mockRepo.findOne.mockResolvedValue(null); // pas de doublon
      const zone = makeZone({ name: 'Midoun', price: 15 });
      mockRepo.create.mockReturnValue(zone);
      mockRepo.save.mockResolvedValue(zone);

      const result = await service.create(dto);

      expect(result).toEqual(zone);
      expect(mockRepo.save).toHaveBeenCalledTimes(1);
    });

    it('lève ConflictException si le nom existe déjà', async () => {
      mockRepo.findOne.mockResolvedValue(makeZone({ name: 'Midoun' }));

      await expect(service.create(dto)).rejects.toThrow(ConflictException);
      expect(mockRepo.save).not.toHaveBeenCalled();
    });
  });

  // ── update() ──────────────────────────────────────────────────────────────

  describe('update()', () => {
    it('met à jour la zone si le nouveau nom est libre', async () => {
      const zone = makeZone();
      mockRepo.findOne
        .mockResolvedValueOnce(zone)   // findOne(id) — existence
        .mockResolvedValueOnce(null);  // findByName — pas de doublon

      const updated = makeZone({ name: 'Nouveau', price: 20 });
      mockRepo.save.mockResolvedValue(updated);

      const result = await service.update('zone-uuid', { name: 'Nouveau', price: 20 });

      expect(result).toEqual(updated);
    });

    it('ne vérifie pas le nom si le nouveau nom = nom actuel', async () => {
      const zone = makeZone({ name: 'Houmet Souk' });
      mockRepo.findOne.mockResolvedValueOnce(zone);
      mockRepo.save.mockResolvedValue(zone);

      await service.update('zone-uuid', { name: 'Houmet Souk', price: 12 });

      // findByName ne doit pas être appelé pour le nom identique
      expect(mockRepo.findOne).toHaveBeenCalledTimes(1);
    });

    it('lève ConflictException si le nouveau nom est déjà pris', async () => {
      const zone = makeZone({ name: 'Ancien nom' });
      mockRepo.findOne
        .mockResolvedValueOnce(zone)              // existence
        .mockResolvedValueOnce(makeZone({ name: 'Midoun' })); // doublon

      await expect(
        service.update('zone-uuid', { name: 'Midoun' }),
      ).rejects.toThrow(ConflictException);

      expect(mockRepo.save).not.toHaveBeenCalled();
    });

    it('lève NotFoundException si la zone est introuvable', async () => {
      mockRepo.findOne.mockResolvedValue(null);

      await expect(service.update('bad-uuid', { price: 5 })).rejects.toThrow(NotFoundException);
    });
  });

  // ── remove() — soft delete ────────────────────────────────────────────────

  describe('remove()', () => {
    it('désactive la zone (isActive = false) sans la supprimer', async () => {
      const zone = makeZone({ isActive: true });
      mockRepo.findOne.mockResolvedValue(zone);
      mockRepo.save.mockResolvedValue({ ...zone, isActive: false });

      await service.remove('zone-uuid');

      expect(mockRepo.save).toHaveBeenCalledWith(
        expect.objectContaining({ isActive: false }),
      );
      expect(mockRepo.remove).not.toHaveBeenCalled();
    });

    it('lève NotFoundException si la zone est introuvable', async () => {
      mockRepo.findOne.mockResolvedValue(null);

      await expect(service.remove('bad-uuid')).rejects.toThrow(NotFoundException);
    });
  });

  // ── hardDelete() ──────────────────────────────────────────────────────────

  describe('hardDelete()', () => {
    it('supprime physiquement la zone', async () => {
      const zone = makeZone();
      mockRepo.findOne.mockResolvedValue(zone);
      mockRepo.remove.mockResolvedValue(zone);

      await service.hardDelete('zone-uuid');

      expect(mockRepo.remove).toHaveBeenCalledWith(zone);
      expect(mockRepo.save).not.toHaveBeenCalled();
    });

    it('lève NotFoundException si la zone est introuvable', async () => {
      mockRepo.findOne.mockResolvedValue(null);

      await expect(service.hardDelete('bad-uuid')).rejects.toThrow(NotFoundException);
    });
  });

  // ── calculateDeliveryPrice() ──────────────────────────────────────────────

  describe('calculateDeliveryPrice()', () => {
    // La zone est lue par la transaction de l'appelant
    const findOne = jest.fn();
    const manager = { findOne } as unknown as EntityManager;
    it('retourne le prix de la zone active correspondante', async () => {
      findOne.mockResolvedValue(makeZone({ price: 12 }));

      const price = await service.calculateDeliveryPrice(manager, 'Houmet Souk');

      expect(price).toBe(12);
      expect(findOne).toHaveBeenCalledWith(DeliveryZone, {
        where: { name: 'Houmet Souk', isActive: true },
      });
    });

    it('lève NotFoundException si la zone est introuvable ou inactive', async () => {
      findOne.mockResolvedValue(null);

      await expect(
        service.calculateDeliveryPrice(manager, 'Zone inconnue'),
      ).rejects.toThrow(NotFoundException);
    });

    it('retourne un number (pas un string) même si la DB stocke en decimal', async () => {
      findOne.mockResolvedValue(makeZone({ price: decimalTransformer.from('7.50') as number }));

      const price = await service.calculateDeliveryPrice(manager, 'Houmet Souk');

      expect(typeof price).toBe('number');
      expect(price).toBe(7.5);
    });
  });
});
