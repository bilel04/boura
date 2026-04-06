import {
  Injectable,
  Logger,
  NotFoundException,
  ConflictException,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { Category } from './entities/category.entity';
import { CreateCategoryDto } from './dto/create-category.dto';
import { UpdateCategoryDto } from './dto/update-category.dto';
import { RedisService } from 'src/redis/redis.service';

const CACHE_TTL = 600; // 10 min

@Injectable()
export class CategoriesService {
  private readonly logger = new Logger(CategoriesService.name);

  constructor(
    @InjectRepository(Category)
    private categoriesRepository: Repository<Category>,
    private redisService: RedisService,
  ) {}

  // Public: Liste catégories actives (pour frontend client)
  async findAllPublic(): Promise<Category[]> {
    const cacheKey = 'categories:public';
    const cached = await this.redisService.get<Category[]>(cacheKey);
    if (cached) return cached;

    const result = await this.categoriesRepository.find({
      where: { isActive: true },
      order: { displayOrder: 'ASC', name: 'ASC' },
    });

    await this.redisService.set(cacheKey, result, CACHE_TTL);
    return result;
  }

  // Admin: Liste toutes les catégories
  async findAll(): Promise<Category[]> {
    const cacheKey = 'categories:all';
    const cached = await this.redisService.get<Category[]>(cacheKey);
    if (cached) return cached;

    const result = await this.categoriesRepository.find({
      order: { displayOrder: 'ASC', name: 'ASC' },
    });

    await this.redisService.set(cacheKey, result, CACHE_TTL);
    return result;
  }

  // Public: Get par slug (pour URL friendly)
  async findBySlug(slug: string): Promise<Category> {
    const cacheKey = `category:slug:${slug}`;
    const cached = await this.redisService.get<Category>(cacheKey);
    if (cached) return cached;

    const category = await this.categoriesRepository.findOne({
      where: { slug, isActive: true },
    });

    if (!category) {
      throw new NotFoundException(`Catégorie avec slug "${slug}" introuvable`);
    }

    await this.redisService.set(cacheKey, category, CACHE_TTL);
    return category;
  }

  // Admin: Get par ID
  async findOne(id: string): Promise<Category> {
    const cacheKey = `category:${id}`;
    const cached = await this.redisService.get<Category>(cacheKey);
    if (cached) return cached;

    const category = await this.categoriesRepository.findOne({
      where: { id },
    });

    if (!category) {
      throw new NotFoundException(`Catégorie avec ID ${id} introuvable`);
    }

    await this.redisService.set(cacheKey, category, CACHE_TTL);
    return category;
  }

  async create(createCategoryDto: CreateCategoryDto): Promise<Category> {
    const { name, slug, description, imageUrl, displayOrder, isActive } = createCategoryDto;

    // Si slug fourni, vérifier qu'il n'existe pas déjà
    if (slug) {
      const existingCategory = await this.categoriesRepository.findOne({
        where: { slug },
      });

      if (existingCategory) {
        throw new ConflictException(`Une catégorie avec le slug "${slug}" existe déjà`);
      }
    }

    // Créer catégorie (slug auto-généré par hook si non fourni)
    const category = this.categoriesRepository.create({
      name,
      slug,
      description,
      imageUrl,
      displayOrder: displayOrder ?? 0,
      isActive: isActive ?? true,
    });

    const savedCategory = await this.categoriesRepository.save(category);
    this.logger.log(`Catégorie créée: "${savedCategory.name}" (slug: ${savedCategory.slug})`);

    await Promise.all([
      this.redisService.del('categories:public'),
      this.redisService.del('categories:all'),
    ]);

    return savedCategory;
  }

  async update(id: string, updateCategoryDto: UpdateCategoryDto): Promise<Category> {
    const category = await this.findOne(id);

    // Si slug change, vérifier qu'il n'existe pas déjà
    if (updateCategoryDto.slug && updateCategoryDto.slug !== category.slug) {
      const existingCategory = await this.categoriesRepository.findOne({
        where: { slug: updateCategoryDto.slug },
      });

      if (existingCategory) {
        throw new ConflictException(`Une catégorie avec le slug "${updateCategoryDto.slug}" existe déjà`);
      }
    }

    await this.categoriesRepository.update(id, updateCategoryDto);

    await Promise.all([
      this.redisService.del('categories:public'),
      this.redisService.del('categories:all'),
      this.redisService.del(`category:${id}`),
      this.redisService.del(`category:slug:${category.slug}`),
    ]);

    return this.findOne(id);
  }

  async remove(id: string): Promise<{ message: string }> {
    const category = await this.findOne(id);

    await this.categoriesRepository.update(id, { isActive: false });
    this.logger.log(`Catégorie désactivée: "${category.name}" (ID: ${id})`);

    await Promise.all([
      this.redisService.del('categories:public'),
      this.redisService.del('categories:all'),
      this.redisService.del(`category:${id}`),
      this.redisService.del(`category:slug:${category.slug}`),
    ]);

    return {
      message: `Catégorie "${category.name}" désactivée avec succès`,
    };
  }

  // Helper: Slug disponible ?
  async isSlugAvailable(slug: string, excludeId?: string): Promise<boolean> {
    const query = this.categoriesRepository.createQueryBuilder('category')
      .where('category.slug = :slug', { slug });

    if (excludeId) {
      query.andWhere('category.id != :excludeId', { excludeId });
    }

    const count = await query.getCount();
    return count === 0;
  }
}
