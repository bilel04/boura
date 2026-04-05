import {
    ConflictException,
    Injectable,
    NotFoundException
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { Category } from '../categories/entities/category.entity';
import { Product } from '../products/entities/product.entity';
import { AddCompositionDto } from './dto/add-composition.dto';
import { CreateBouquetDto } from './dto/create-bouquet.dto';
import { UpdateBouquetDto } from './dto/update-bouquet.dto';
import { BouquetComposition } from './entities/bouquet-composition.entity';
import { Bouquet } from './entities/bouquet.entity';

@Injectable()
export class BouquetsService {
  constructor(
    @InjectRepository(Bouquet)
    private bouquetsRepository: Repository<Bouquet>,
    @InjectRepository(BouquetComposition)
    private compositionsRepository: Repository<BouquetComposition>,
    @InjectRepository(Product)
    private productsRepository: Repository<Product>,
    @InjectRepository(Category)
    private categoriesRepository: Repository<Category>,
  ) {}

  // Public: Liste bouquets actifs (optionnel: filter par catégorie)
  async findAllPublic(categorySlug?: string): Promise<Bouquet[]> {
    const queryBuilder = this.bouquetsRepository
      .createQueryBuilder('bouquet')
      .leftJoinAndSelect('bouquet.category', 'category')
      .leftJoinAndSelect('bouquet.compositions', 'compositions')
      .leftJoinAndSelect('compositions.product', 'product')
      .where('bouquet.is_available = :available', { available: true });

    if (categorySlug) {
      queryBuilder.andWhere('category.slug = :slug', { slug: categorySlug });
    }

    return queryBuilder
      .orderBy('bouquet.is_featured', 'DESC')
      .addOrderBy('bouquet.created_at', 'DESC')
      .getMany();
  }

  // Public: Bouquets featured
  async findFeatured(): Promise<Bouquet[]> {
    return this.bouquetsRepository.find({
      where: { isFeatured: true, isAvailable: true },
      relations: ['category', 'compositions', 'compositions.product'],
      order: { createdAt: 'DESC' },
      take: 6, // Max 6 featured
    });
  }

  // Admin: Tous les bouquets
  async findAll(): Promise<Bouquet[]> {
    return this.bouquetsRepository.find({
      relations: ['category', 'compositions', 'compositions.product'],
      order: { createdAt: 'DESC' },
    });
  }

  async findOne(id: string): Promise<Bouquet> {
    const bouquet = await this.bouquetsRepository.findOne({
      where: { id },
      relations: ['category', 'compositions', 'compositions.product'],
    });

    if (!bouquet) {
      throw new NotFoundException(`Bouquet avec ID ${id} introuvable`);
    }

    return bouquet;
  }

  async create(createBouquetDto: CreateBouquetDto): Promise<Bouquet> {
    const { categoryId, compositions, ...bouquetData } = createBouquetDto;

    // Vérifier que la catégorie existe
    const category = await this.categoriesRepository.findOne({
      where: { id: categoryId },
    });

    if (!category) {
      throw new NotFoundException(
        `Catégorie avec ID ${categoryId} introuvable`,
      );
    }

    // Créer bouquet
    const bouquet = this.bouquetsRepository.create({
      ...bouquetData,
      categoryId,
    });

    const savedBouquet = await this.bouquetsRepository.save(bouquet);

    // Ajouter compositions si fournies
    if (compositions && compositions.length > 0) {
      for (const comp of compositions) {
        await this.addComposition(savedBouquet.id, comp);
      }
    }

    return this.findOne(savedBouquet.id);
  }

  async update(
    id: string,
    updateBouquetDto: UpdateBouquetDto,
  ): Promise<Bouquet> {
    await this.findOne(id); // Vérifier existence

    // Si categoryId change, vérifier qu'elle existe
    if (updateBouquetDto.categoryId) {
      const category = await this.categoriesRepository.findOne({
        where: { id: updateBouquetDto.categoryId },
      });

      if (!category) {
        throw new NotFoundException(
          `Catégorie avec ID ${updateBouquetDto.categoryId} introuvable`,
        );
      }
    }

    await this.bouquetsRepository.update(id, updateBouquetDto);

    return this.findOne(id);
  }

  async remove(id: string): Promise<{ message: string }> {
    const bouquet = await this.findOne(id);

    // Soft delete
    await this.bouquetsRepository.update(id, { isAvailable: false });

    return {
      message: `Bouquet "${bouquet.name}" désactivé avec succès`,
    };
  }

  // Gestion Compositions
  async addComposition(
    bouquetId: string,
    addCompositionDto: AddCompositionDto,
  ): Promise<BouquetComposition> {
    const bouquet = await this.findOne(bouquetId);
    const { productId, quantity } = addCompositionDto;

    // Vérifier que le produit existe
    const product = await this.productsRepository.findOne({
      where: { id: productId },
    });

    if (!product) {
      throw new NotFoundException(`Produit avec ID ${productId} introuvable`);
    }

    // Vérifier que le produit n'est pas déjà dans ce bouquet
    const existing = await this.compositionsRepository.findOne({
      where: { bouquetId, productId },
    });

    if (existing) {
      throw new ConflictException(
        `Le produit "${product.name}" est déjà dans ce bouquet`,
      );
    }

    // Créer composition
    const composition = this.compositionsRepository.create({
      bouquetId,
      productId,
      quantity,
    });

    return this.compositionsRepository.save(composition);
  }

  async removeComposition(
    bouquetId: string,
    productId: string,
  ): Promise<{ message: string }> {
    await this.findOne(bouquetId); // Vérifier bouquet existe

    const composition = await this.compositionsRepository.findOne({
      where: { bouquetId, productId },
      relations: ['product'],
    });

    if (!composition) {
      throw new NotFoundException(
        `Composition introuvable pour ce bouquet et produit`,
      );
    }

    await this.compositionsRepository.remove(composition);

    return {
      message: `Produit "${composition.product.name}" retiré du bouquet`,
    };
  }

  // Helper: Vérifier disponibilité (tous les produits en stock ?)
  async checkAvailability(bouquetId: string): Promise<boolean> {
    const bouquet = await this.findOne(bouquetId);

    if (!bouquet.compositions || bouquet.compositions.length === 0) {
      return false;
    }

    for (const comp of bouquet.compositions) {
      if (!comp.product.isAvailable) {
        return false;
      }
      if (comp.product.stockQuantity < comp.quantity) {
        return false;
      }
    }

    return true;
  }

  // Helper: Calculer prix total
  async calculatePrice(bouquetId: string): Promise<number> {
    const bouquet = await this.findOne(bouquetId);
    return bouquet.calculated_price;
  }
}
