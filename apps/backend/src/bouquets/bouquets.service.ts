import {
  ConflictException,
  Injectable,
  Logger,
  NotFoundException,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { In, Repository } from 'typeorm';
import { Category } from '../categories/entities/category.entity';
import { Product } from '../products/entities/product.entity';
import { AddCompositionDto } from './dto/add-composition.dto';
import { CreateBouquetDto } from './dto/create-bouquet.dto';
import { UpdateBouquetDto } from './dto/update-bouquet.dto';
import { BouquetComposition } from './entities/bouquet-composition.entity';
import { Bouquet, BouquetStatus } from './entities/bouquet.entity';
import { RedisService } from 'src/redis/redis.service';

export const BOUQUET_SORT_OPTIONS = [
  'price_asc',
  'price_desc',
  'name_asc',
  'name_desc',
  'newest',
] as const;

export type BouquetSortBy = (typeof BOUQUET_SORT_OPTIONS)[number];

type BouquetImages = { thumbnail?: string; main?: string } | null;

export interface SearchAdminItem {
  id: string;
  name: string;
  calculatedPrice: number;
  thumbnail: string | null;
}

export interface SearchAdminResult {
  data: SearchAdminItem[];
  pagination: { page: number; limit: number; total: number; hasMore: boolean };
}

interface FindAllParams {
  page: number;
  limit: number;
  search?: string;
  categories?: string[];
  minPrice?: number;
  maxPrice?: number;
  sortBy?: BouquetSortBy;
}

interface FindAllAdminParams {
  page: number;
  limit: number;
  search?: string;
  status?: BouquetStatus;
  categoryId?: string;
  sortBy?: string;
  order?: 'ASC' | 'DESC';
}

@Injectable()
export class BouquetsService {
  private readonly logger = new Logger(BouquetsService.name);

  constructor(
    @InjectRepository(Bouquet)
    private readonly bouquetsRepository: Repository<Bouquet>,
    @InjectRepository(BouquetComposition)
    private readonly compositionsRepository: Repository<BouquetComposition>,
    @InjectRepository(Product)
    private readonly productsRepository: Repository<Product>,
    @InjectRepository(Category)
    private readonly categoriesRepository: Repository<Category>,
    private readonly redisService: RedisService,
  ) {}

  async findAllAdmin(params: FindAllAdminParams) {
    const {
      page = 1,
      limit = 10,
      search,
      status,
      categoryId,
      sortBy = 'created_at',
      order = 'DESC',
    } = params;

    const query = this.bouquetsRepository
      .createQueryBuilder('bouquet')
      .leftJoinAndSelect('bouquet.category', 'category')
      .leftJoinAndSelect('bouquet.compositions', 'compositions')
      .leftJoinAndSelect('compositions.product', 'product');

    if (search) {
      query.andWhere(
        '(bouquet.name ILIKE :search OR bouquet.description ILIKE :search)',
        { search: `%${search}%` },
      );
    }

    if (status) {
      query.andWhere('bouquet.status = :status', { status });
    }

    if (categoryId) {
      query.andWhere('bouquet.categoryId = :categoryId', { categoryId });
    }

    const sortMap: Record<string, string> = {
      name: 'bouquet.name',
      price: 'bouquet.price',
      created_at: 'bouquet.createdAt',
    };

    query
      .orderBy(sortMap[sortBy] ?? 'bouquet.createdAt', order)
      .addOrderBy('bouquet.id', 'ASC'); // tie-breaker

    const skip = (page - 1) * limit;
    query.skip(skip).take(limit);

    const [data, total] = await query.getManyAndCount();

    return {
      data,
      total,
      page,
      limit,
      totalPages: Math.ceil(total / limit),
    };
  }

  async findAllPaginated(params: FindAllParams) {
    const {
      page = 1,
      limit = 12,
      search,
      categories,
      minPrice,
      maxPrice,
      sortBy = 'newest',
    } = params;

    const cacheKey = `bouquets:${JSON.stringify(params)}`;

    const cached = await this.redisService.get(cacheKey);

    if (cached) {
      return cached;
    }

    // Query builder
    const query = this.bouquetsRepository
      .createQueryBuilder('bouquet')
      .where('bouquet.status = :status', { status: BouquetStatus.AVAILABLE });

    // Filtre recherche
    if (search) {
      query.andWhere(
        '(bouquet.name ILIKE :search OR bouquet.description ILIKE :search)',
        { search: `%${search}%` },
      );
    }

    // Filtre catégories
    if (categories && categories.length > 0) {
      query.andWhere('bouquet.category IN (:...categories)', { categories });
    }

    // Filtre prix
    if (minPrice !== undefined && maxPrice !== undefined) {
      query.andWhere('bouquet.price BETWEEN :minPrice AND :maxPrice', {
        minPrice,
        maxPrice,
      });
    } else if (minPrice !== undefined) {
      query.andWhere('bouquet.price >= :minPrice', { minPrice });
    } else if (maxPrice !== undefined) {
      query.andWhere('bouquet.price <= :maxPrice', { maxPrice });
    }

    // Tri
    switch (sortBy) {
      case 'price_asc':
        query.orderBy('bouquet.price', 'ASC');
        break;
      case 'price_desc':
        query.orderBy('bouquet.price', 'DESC');
        break;
      case 'name_asc':
        query.orderBy('bouquet.name', 'ASC');
        break;
      case 'name_desc':
        query.orderBy('bouquet.name', 'DESC');
        break;
      case 'newest':
      default:
        query.orderBy('bouquet.created_at', 'DESC');
        break;
    }

    // Pagination
    const skip = (page - 1) * limit;
    query.skip(skip).take(limit);

    // Exécuter
    const [data, total] = await query.getManyAndCount();

    const totalPages = Math.ceil(total / limit);

    // 3. Set cache (5 minutes)
    await this.redisService.set(
      cacheKey,
      {
        data,
        pagination: {
          page,
          limit,
          total,
          totalPages,
          hasMore: page < totalPages,
        },
      },
      300,
    );

    return {
      data,
      pagination: {
        page,
        limit,
        total,
        totalPages,
        hasMore: page < totalPages,
      },
    };
  }

  // Public: Liste bouquets actifs (optionnel: filter par catégorie)
  async findAllPublic(categorySlug?: string): Promise<Bouquet[]> {
    const cacheKey = `bouquets:public:${categorySlug ?? 'all'}`;
    const cached: Bouquet[] | null = await this.redisService.get(cacheKey);
    if (cached) return cached;

    const queryBuilder = this.bouquetsRepository
      .createQueryBuilder('bouquet')
      .leftJoinAndSelect('bouquet.category', 'category')
      .leftJoinAndSelect('bouquet.compositions', 'compositions')
      .leftJoinAndSelect('compositions.product', 'product')
      .where('bouquet.status = :available', {
        available: BouquetStatus.AVAILABLE,
      });

    if (categorySlug) {
      queryBuilder.andWhere('category.slug = :slug', { slug: categorySlug });
    }

    const result = await queryBuilder
      .orderBy('bouquet.is_featured', 'DESC')
      .addOrderBy('bouquet.created_at', 'DESC')
      .getMany();

    await this.redisService.set(cacheKey, result, 300); // 5 min
    return result;
  }

  // Public: Bouquets featured
  async findFeatured(): Promise<Bouquet[]> {
    const cacheKey = 'bouquets:featured';

    const cached: Bouquet[] | null = await this.redisService.get(cacheKey);
    if (cached) return cached;

    const featuredBouquets = await this.bouquetsRepository.find({
      where: { isFeatured: true, status: BouquetStatus.AVAILABLE },
      relations: ['category', 'compositions', 'compositions.product'],
      order: { createdAt: 'DESC' },
      take: 6, // Max 6 featured
    });
    await this.redisService.set(cacheKey, featuredBouquets, 600); // 10 min

    return featuredBouquets;
  }

  // Admin: Recherche bouquets pour autocomplete (avec calculatedPrice)
  async searchAdmin(q: string, page: number, limit: number) {
    const cacheKey = `bouquets:search:${q}:${page}:${limit}`;
    const cached = await this.redisService.get<SearchAdminResult>(cacheKey);
    if (cached) return cached;

    // Factories partagées — évite de dupliquer les conditions WHERE
    const buildBase = () =>
      this.bouquetsRepository
        .createQueryBuilder('bouquet')
        .where('bouquet.name ILIKE :q', { q: `%${q}%` })
        .andWhere('bouquet.status = :available', { available: 'available' });

    // Prix calculé inline via sous-requête — supprime les 2 joins profonds
    const [total, raw] = await Promise.all([
      buildBase().getCount(),
      buildBase()
        .select('bouquet.id', 'id')
        .addSelect('bouquet.name', 'name')
        .addSelect('bouquet.images', 'images')
        .addSelect(
          `COALESCE(bouquet.price, (
            SELECT SUM(p.price * bc.quantity)
            FROM bouquet_compositions bc
            JOIN products p ON p.id = bc.product_id
            WHERE bc.bouquet_id = bouquet.id
          ))`,
          'calculatedPrice',
        )
        .orderBy('bouquet.name', 'ASC')
        .skip((page - 1) * limit)
        .take(limit)
        .getRawMany<{ id: string; name: string; images: BouquetImages; calculatedPrice: string }>(),
    ]);

    const data = raw.map((r) => ({
      id: r.id,
      name: r.name,
      calculatedPrice: Number.parseFloat(r.calculatedPrice) || 0,
      thumbnail: r.images?.thumbnail ?? r.images?.main ?? null,
    }));

    const result = {
      data,
      pagination: {
        page,
        limit,
        total,
        hasMore: page * limit < total,
      },
    };

    await this.redisService.set(cacheKey, result, 30); // 30s — autocomplete
    return result;
  }

  async findOne(id: string): Promise<Bouquet> {
    const cacheKey = `bouquet:${id}`;

    const cached: Bouquet | null = await this.redisService.get(cacheKey);
    if (cached) return cached;

    const bouquet = await this.bouquetsRepository.findOne({
      where: { id },
      relations: ['category', 'compositions', 'compositions.product'],
    });

    if (!bouquet) {
      throw new NotFoundException(`Bouquet avec ID ${id} introuvable`);
    }

    await this.redisService.set(cacheKey, bouquet, 600); // 10 min

    return bouquet;
  }

  async findBySlug(slug: string): Promise<Bouquet> {
    const cacheKey = `bouquet:slug:${slug}`;

    const cached: Bouquet | null = await this.redisService.get(cacheKey);
    if (cached) return cached;

    const bouquet = await this.bouquetsRepository.findOne({
      where: { slug },
      relations: ['category', 'compositions', 'compositions.product'],
    });

    if (!bouquet) {
      throw new NotFoundException(`Bouquet avec slug "${slug}" introuvable`);
    }

    await this.redisService.set(cacheKey, bouquet, 600);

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

    // Ajouter compositions si fournies — batch INSERT (1 requête)
    if (compositions && compositions.length > 0) {
      const productIds = compositions.map((c) => c.productId);
      const products = await this.productsRepository.find({
        where: { id: In(productIds) },
        select: ['id'],
      });
      const foundIds = new Set(products.map((p) => p.id));
      for (const comp of compositions) {
        if (!foundIds.has(comp.productId)) {
          throw new NotFoundException(`Produit avec ID ${comp.productId} introuvable`);
        }
      }
      await this.compositionsRepository.insert(
        compositions.map((comp) =>
          this.compositionsRepository.create({
            bouquetId: savedBouquet.id,
            productId: comp.productId,
            quantity: comp.quantity,
          }),
        ),
      );
    }

    const result = await this.findOne(savedBouquet.id);
    this.logger.log(`Bouquet créé: "${result.name}" (ID: ${result.id})`);
    return result;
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

    await Promise.all([
      this.redisService.del(`bouquet:${id}`),
      this.redisService.del('bouquets:featured'),
      this.redisService.del('bouquets:public:all'),
    ]);

    return this.findOne(id);
  }

  async remove(id: string): Promise<{ message: string }> {
    const bouquet = await this.findOne(id);

    await this.bouquetsRepository.update(id, { isFeatured: false, status: BouquetStatus.OUT_OF_STOCK });
    this.logger.log(`Bouquet désactivé: "${bouquet.name}" (ID: ${id})`);

    await Promise.all([
      this.redisService.del(`bouquet:${id}`),
      this.redisService.del('bouquets:featured'),
      this.redisService.del('bouquets:public:all'),
    ]);

    return {
      message: `Bouquet "${bouquet.name}" désactivé avec succès`,
    };
  }

  // Gestion Compositions
  async addComposition(
    bouquetId: string,
    addCompositionDto: AddCompositionDto,
  ): Promise<BouquetComposition> {
    await this.findOne(bouquetId);
    const { productId, quantity } = addCompositionDto;

    const product = await this.productsRepository.findOne({
      where: { id: productId },
    });

    if (!product) {
      throw new NotFoundException(`Produit avec ID ${productId} introuvable`);
    }

    const existing = await this.compositionsRepository.findOne({
      where: { bouquetId, productId },
    });

    if (existing) {
      throw new ConflictException(
        `Le produit "${product.name}" est déjà dans ce bouquet`,
      );
    }

    const composition = this.compositionsRepository.create({
      bouquetId,
      productId,
      quantity,
    });

    const saved = await this.compositionsRepository.save(composition);

    await Promise.all([
      this.redisService.del(`bouquet:${bouquetId}`),
      this.redisService.del('bouquets:featured'),
      this.redisService.del('bouquets:public:all'),
    ]);

    return saved;
  }

  async removeComposition(
    bouquetId: string,
    productId: string,
  ): Promise<{ message: string }> {
    await this.findOne(bouquetId);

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

    await Promise.all([
      this.redisService.del(`bouquet:${bouquetId}`),
      this.redisService.del('bouquets:featured'),
      this.redisService.del('bouquets:public:all'),
    ]);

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
