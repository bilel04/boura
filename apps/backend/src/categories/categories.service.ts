import {
  Injectable,
  Logger,
  NotFoundException,
  ConflictException,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { Category } from './entities/category.entity';
import { Bouquet, BouquetStatus } from '../bouquets/entities/bouquet.entity';
import { effectivePriceSql } from '../bouquets/effective-price';
import { CreateCategoryDto } from './dto/create-category.dto';
import { UpdateCategoryDto } from './dto/update-category.dto';
import {
  CategoryWithCountDto,
  PublicCategoryDto,
  BouquetSummaryDto,
  DeactivateCheckDto,
} from './dto/category-response.dto';

@Injectable()
export class CategoriesService {
  private readonly logger = new Logger(CategoriesService.name);

  constructor(
    @InjectRepository(Category)
    private readonly categoriesRepository: Repository<Category>,
    @InjectRepository(Bouquet)
    private readonly bouquetsRepository: Repository<Bouquet>,
  ) {}

  // Public: Liste catégories actives (pour frontend client)
  // Le compteur et le prix minimum ne portent que sur les bouquets disponibles,
  // ceux que la liste publique affiche.
  async findAllPublic(): Promise<PublicCategoryDto[]> {
    const { entities, raw } = await this.categoriesRepository
      .createQueryBuilder('category')
      .addSelect(
        (subQuery) =>
          subQuery
            .select('COUNT(bouquet.id)', 'cnt')
            .from(Bouquet, 'bouquet')
            .where('bouquet.category_id = category.id')
            .andWhere('bouquet.status = :status'),
        'bouquetCount',
      )
      .addSelect(
        (subQuery) =>
          subQuery
            // Un prix effectif à 0 signifie « prix inconnu » : il ne compte pas
            .select(`MIN(NULLIF(${effectivePriceSql('bouquet')}, 0))`, 'min')
            .from(Bouquet, 'bouquet')
            .where('bouquet.category_id = category.id')
            .andWhere('bouquet.status = :status'),
        'minPrice',
      )
      .where('category.is_active = :isActive', { isActive: true })
      .setParameter('status', BouquetStatus.AVAILABLE)
      .orderBy('category.display_order', 'ASC')
      .addOrderBy('category.name', 'ASC')
      .getRawAndEntities();

    return entities.map((entity, index) => {
      const minPrice = raw[index]?.minPrice;

      return {
        ...entity,
        bouquetCount: Number.parseInt(raw[index]?.bouquetCount ?? '0', 10),
        minPrice: minPrice === null || minPrice === undefined ? null : Number(minPrice),
      };
    });
  }

  // Admin: Liste toutes les catégories avec le nombre de bouquets liés
  async findAll(): Promise<CategoryWithCountDto[]> {
    const { entities, raw } = await this.categoriesRepository
      .createQueryBuilder('category')
      .addSelect(
        (subQuery) =>
          subQuery
            .select('COUNT(bouquet.id)', 'cnt')
            .from(Bouquet, 'bouquet')
            .where('bouquet.category_id = category.id'),
        'bouquetCount',
      )
      .orderBy('category.display_order', 'ASC')
      .addOrderBy('category.name', 'ASC')
      .getRawAndEntities();

    const result: CategoryWithCountDto[] = entities.map((entity, index) => ({
      ...entity,
      bouquetCount: Number.parseInt(raw[index]?.bouquetCount ?? '0', 10),
    }));

    return result;
  }

  // Public: Get par slug (pour URL friendly)
  async findBySlug(slug: string): Promise<Category> {
    const category = await this.categoriesRepository.findOne({
      where: { slug, isActive: true },
    });

    if (!category) {
      throw new NotFoundException(`Catégorie avec slug "${slug}" introuvable`);
    }

    return category;
  }

  // Admin: Get par ID
  async findOne(id: string): Promise<Category> {
    const category = await this.categoriesRepository.findOne({
      where: { id },
    });

    if (!category) {
      throw new NotFoundException(`Catégorie avec ID ${id} introuvable`);
    }

    return category;
  }

  // Admin: Liste des bouquets liés à une catégorie
  async findBouquetsByCategory(id: string): Promise<BouquetSummaryDto[]> {
    await this.findOne(id);

    const bouquets = await this.bouquetsRepository.find({
      where: { categoryId: id },
      select: ['id', 'name', 'status', 'price', 'images'],
      order: { name: 'ASC' },
    });

    return bouquets.map((b) => ({
      id: b.id,
      name: b.name,
      status: b.status,
      price: b.price !== undefined && b.price !== null ? Number(b.price) : undefined,
      thumbnailUrl: b.images?.thumbnail ?? b.images?.main,
    }));
  }

  // Admin: Vérifier si une catégorie peut être désactivée
  async checkDeactivate(id: string): Promise<DeactivateCheckDto> {
    await this.findOne(id);

    const bouquetCount = await this.bouquetsRepository.count({
      where: { categoryId: id },
    });

    if (bouquetCount > 0) {
      return {
        canDeactivate: false,
        bouquetCount,
        message: `Impossible de désactiver cette catégorie : ${bouquetCount} bouquet${bouquetCount > 1 ? 's sont liés' : ' est lié'} à cette catégorie.`,
      };
    }

    return {
      canDeactivate: true,
      bouquetCount: 0,
      message: 'Cette catégorie peut être désactivée.',
    };
  }

  async activate(id: string): Promise<Category> {
    const category = await this.findOne(id);

    if (category.isActive) {
      throw new ConflictException(`La catégorie "${category.name}" est déjà active`);
    }

    await this.categoriesRepository.update(id, { isActive: true });
    this.logger.log(`Catégorie activée: "${category.name}" (ID: ${id})`);

    return this.findOne(id);
  }

  private slugify(text: string): string {
    return text
      .toLowerCase()
      .normalize('NFD')
      .replaceAll(/[\u0300-\u036f]/g, '')
      .replaceAll(/[^a-z0-9\s-]/g, '')
      .trim()
      .replaceAll(/[\s_]+/g, '-')
      .replaceAll(/-+/g, '-')
      .replaceAll(/^-|-$/g, '');
  }

  async create(createCategoryDto: CreateCategoryDto): Promise<Category> {
    const { name, description, imageUrl, isActive } = createCategoryDto;

    const slug = createCategoryDto.slug ?? this.slugify(name);

    const existing = await this.categoriesRepository.findOne({ where: { slug } });
    if (existing) {
      throw new ConflictException(`Une catégorie avec le slug "${slug}" existe déjà`);
    }

    const raw = await this.categoriesRepository
      .createQueryBuilder('category')
      .select('MAX(category.display_order)', 'maxOrder')
      .getRawOne<{ maxOrder: number | null }>();

    const category = this.categoriesRepository.create({
      name,
      slug,
      description,
      imageUrl,
      displayOrder: (raw?.maxOrder ?? -1) + 1,
      isActive: isActive ?? true,
    });

    const savedCategory = await this.categoriesRepository.save(category);
    this.logger.log(`Catégorie créée: "${savedCategory.name}" (slug: ${savedCategory.slug})`);

    return savedCategory;
  }

  async update(id: string, updateCategoryDto: UpdateCategoryDto): Promise<Category> {
    const category = await this.findOne(id);

    if (updateCategoryDto.slug && updateCategoryDto.slug !== category.slug) {
      const existingCategory = await this.categoriesRepository.findOne({
        where: { slug: updateCategoryDto.slug },
      });

      if (existingCategory) {
        throw new ConflictException(`Une catégorie avec le slug "${updateCategoryDto.slug}" existe déjà`);
      }
    }

    await this.categoriesRepository.update(id, updateCategoryDto);

    return this.findOne(id);
  }

  async remove(id: string): Promise<{ message: string }> {
    const category = await this.findOne(id);

    const bouquetCount = await this.bouquetsRepository.count({
      where: { categoryId: id },
    });

    if (bouquetCount > 0) {
      throw new ConflictException(
        `Impossible de désactiver "${category.name}" : ${bouquetCount} bouquet${bouquetCount > 1 ? 's sont liés' : ' est lié'} à cette catégorie.`,
      );
    }

    await this.categoriesRepository.update(id, { isActive: false });
    this.logger.log(`Catégorie désactivée: "${category.name}" (ID: ${id})`);

    return {
      message: `Catégorie "${category.name}" désactivée avec succès`,
    };
  }

  async isSlugAvailable(slug: string, excludeId?: string): Promise<boolean> {
    const query = this.categoriesRepository
      .createQueryBuilder('category')
      .where('category.slug = :slug', { slug });

    if (excludeId) {
      query.andWhere('category.id != :excludeId', { excludeId });
    }

    const count = await query.getCount();
    return count === 0;
  }
}
