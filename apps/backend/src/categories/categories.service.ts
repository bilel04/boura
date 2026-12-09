import {
  Injectable,
  Logger,
  NotFoundException,
  ConflictException,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository, SelectQueryBuilder } from 'typeorm';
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

// Colonnes brutes ajoutées par categoriesWithBouquetStats (Postgres renvoie
// COUNT et les décimaux en chaînes)
interface BouquetStatsRow {
  bouquetCount: string | null;
  minPrice?: string | null;
}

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
    const { entities, raw } = await this.categoriesWithBouquetStats(BouquetStatus.AVAILABLE)
      .addSelect('stats.min_price', 'minPrice')
      .where('category.is_active = :isActive', { isActive: true })
      .getRawAndEntities<BouquetStatsRow>();

    return entities.map((entity, index) => {
      const minPrice = raw[index]?.minPrice;

      return {
        ...this.withBouquetCount(entity, raw[index]),
        minPrice: minPrice === null || minPrice === undefined ? null : Number(minPrice),
      };
    });
  }

  // Admin: Liste toutes les catégories avec le nombre de bouquets liés
  async findAll(): Promise<CategoryWithCountDto[]> {
    const { entities, raw } = await this.categoriesWithBouquetStats()
      .getRawAndEntities<BouquetStatsRow>();

    return entities.map((entity, index) => this.withBouquetCount(entity, raw[index]));
  }

  // Catégories avec le nombre de leurs bouquets (tous, ou d'un seul statut).
  // Les bouquets sont lus en une passe, groupés par catégorie ; la jointure donne
  // au plus une ligne par catégorie, donc les lignes brutes restent alignées sur
  // les entités. `stats.min_price`, le plus petit prix effectif connu et non nul, n'est
  // calculé que si la requête le sélectionne (Postgres écarte les colonnes
  // inutilisées d'une sous-requête).
  private categoriesWithBouquetStats(status?: BouquetStatus): SelectQueryBuilder<Category> {
    return this.categoriesRepository
      .createQueryBuilder('category')
      .leftJoin(
        (subQuery) => {
          subQuery
            .select('bouquet.category_id', 'category_id')
            .addSelect('COUNT(*)', 'bouquet_count')
            // Un prix effectif à 0 n'est pas un prix affichable : il ne compte pas
            .addSelect(`MIN(NULLIF(${effectivePriceSql('bouquet')}, 0))`, 'min_price')
            .from(Bouquet, 'bouquet')
            .groupBy('bouquet.category_id');

          if (status) {
            subQuery.where('bouquet.status = :status', { status });
          }

          return subQuery;
        },
        'stats',
        'stats.category_id = category.id',
      )
      .addSelect('COALESCE(stats.bouquet_count, 0)', 'bouquetCount')
      .orderBy('category.display_order', 'ASC')
      .addOrderBy('category.name', 'ASC');
  }

  private withBouquetCount(entity: Category, row?: BouquetStatsRow): CategoryWithCountDto {
    return {
      ...entity,
      bouquetCount: Number.parseInt(row?.bouquetCount ?? '0', 10),
    };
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

    const bouquets = await this.bouquetsRepository.createQueryBuilder('bouquet')
      .select('bouquet.id', 'id')
      .addSelect('bouquet.name', 'name')
      .addSelect('bouquet.status', 'status')
      .addSelect('bouquet.images', 'images')
      .addSelect(effectivePriceSql('bouquet'), 'price')
      .where('bouquet.categoryId = :id', { id })
      .orderBy('bouquet.name', 'ASC')
      .addOrderBy('bouquet.id', 'ASC')
      .getRawMany<{
        id: string;
        name: string;
        status: BouquetStatus;
        images: Bouquet['images'];
        price: string | null;
      }>();

    return bouquets.map(bouquet => ({
      id: bouquet.id,
      name: bouquet.name,
      status: bouquet.status,
      price: bouquet.price == null ? undefined : Number(bouquet.price),
      thumbnailUrl: bouquet.images?.thumbnail ?? bouquet.images?.main,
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

    if (updateCategoryDto.isActive === false) await this.assertNotUsed(category);
    await this.categoriesRepository.update(id, updateCategoryDto);

    return this.findOne(id);
  }

  async remove(id: string): Promise<{ message: string }> {
    const category = await this.findOne(id);

    await this.assertNotUsed(category);

    await this.categoriesRepository.update(id, { isActive: false });
    this.logger.log(`Catégorie désactivée: "${category.name}" (ID: ${id})`);

    return {
      message: `Catégorie "${category.name}" désactivée avec succès`,
    };
  }

  private async assertNotUsed(category: Category): Promise<void> {
    const bouquetCount = await this.bouquetsRepository.count({
      where: { categoryId: category.id },
    });

    if (bouquetCount > 0) {
      throw new ConflictException(
        `Impossible de désactiver "${category.name}" : ${bouquetCount} bouquet${bouquetCount > 1 ? 's sont liés' : ' est lié'} à cette catégorie.`,
      );
    }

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
