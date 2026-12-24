import { openShops } from '../common/shop';
import { Injectable, NotFoundException, ConflictException, Logger } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { EntityManager, Repository, In } from 'typeorm';
import { CreateDeliveryZoneDto, UpdateDeliveryZoneDto } from './dto/delivery-zone.dto';
import { DeliveryZone } from './entities/delivery-zone.entity';

@Injectable()
export class DeliveryZonesService {
  private readonly logger = new Logger(DeliveryZonesService.name);

  constructor(
    @InjectRepository(DeliveryZone)
    private readonly deliveryZoneRepository: Repository<DeliveryZone>,
  ) {}

  /**
   * Récupérer toutes les zones de livraison actives
   */
  async findAll(): Promise<DeliveryZone[]> {
    const open = await openShops(this.deliveryZoneRepository.manager);
    return this.deliveryZoneRepository.find({
      where: { isActive: true, shop: In(open) },
      order: { price: 'ASC' }, // Trier par prix croissant
    });
  }

  /**
   * Récupérer toutes les zones (y compris inactives) - Admin only
   */
  async findAllIncludingInactive(): Promise<DeliveryZone[]> {
    return this.deliveryZoneRepository.find({
      order: { price: 'ASC' },
    });
  }

  /**
   * Récupérer une zone par ID
   */
  async findOne(id: string): Promise<DeliveryZone> {
    const zone = await this.deliveryZoneRepository.findOne({
      where: { id },
    });

    if (!zone) {
      throw new NotFoundException(`Zone de livraison avec l'ID ${id} introuvable`);
    }

    return zone;
  }

  /**
   * Récupérer une zone par nom
   */
  async findByName(name: string): Promise<DeliveryZone | null> {
    return this.deliveryZoneRepository.findOne({
      where: { name },
    });
  }

  /**
   * Créer une nouvelle zone de livraison
   */
  async create(createDto: CreateDeliveryZoneDto): Promise<DeliveryZone> {
    // Vérifier si une zone avec ce nom existe déjà
    const existingZone = await this.findByName(createDto.name);
    if (existingZone) {
      throw new ConflictException(`Une zone avec le nom "${createDto.name}" existe déjà`);
    }

    const zone = this.deliveryZoneRepository.create(createDto);
    const savedZone = await this.deliveryZoneRepository.save(zone);

    this.logger.log(`✅ Zone de livraison créée: ${savedZone.name} (${savedZone.price} dt)`);
    return savedZone;
  }

  /**
   * Mettre à jour une zone de livraison
   */
  async update(id: string, updateDto: UpdateDeliveryZoneDto): Promise<DeliveryZone> {
    const zone = await this.findOne(id);

    // Vérifier si le nom est déjà utilisé par une autre zone
    if (updateDto.name && updateDto.name !== zone.name) {
      const existingZone = await this.findByName(updateDto.name);
      if (existingZone) {
        throw new ConflictException(`Une zone avec le nom "${updateDto.name}" existe déjà`);
      }
    }

    // Les champs absents de la requête valent `undefined` sur le DTO : ils ne doivent
    // pas écraser ceux de la zone renvoyée
    Object.assign(zone, Object.fromEntries(Object.entries(updateDto).filter(([, value]) => value !== undefined)));
    const updatedZone = await this.deliveryZoneRepository.save(zone);

    this.logger.log(`✅ Zone de livraison mise à jour: ${updatedZone.name}`);
    return updatedZone;
  }

  /**
   * Supprimer une zone de livraison (soft delete - mettre isActive à false)
   */
  async remove(id: string): Promise<void> {
    const zone = await this.findOne(id);
    zone.isActive = false;
    await this.deliveryZoneRepository.save(zone);

    this.logger.log(`✅ Zone de livraison désactivée: ${zone.name}`);
  }

  /**
   * Supprimer définitivement une zone (hard delete)
   */
  async hardDelete(id: string): Promise<void> {
    const zone = await this.findOne(id);
    await this.deliveryZoneRepository.remove(zone);

    this.logger.log(`✅ Zone de livraison supprimée définitivement: ${zone.name}`);
  }

  /**
   * Calculer le prix de livraison pour une zone donnée
   */
  async calculateDeliveryPrice(manager: EntityManager, zoneName: string): Promise<number> {
    return (await this.findDeliverable(manager, zoneName)).price;
  }

  /** La zone active de ce nom : son tarif et la boutique qui la sert. */
  async findDeliverable(manager: EntityManager, zoneName: string): Promise<DeliveryZone> {
    // Lu par la transaction de la commande : une seconde connexion bloquerait le pool
    const zone = await manager.findOne(DeliveryZone, {
      where: { name: zoneName, isActive: true },
    });

    if (!zone) {
      throw new NotFoundException(`Zone de livraison "${zoneName}" introuvable ou inactive`);
    }

    return zone;
  }
}