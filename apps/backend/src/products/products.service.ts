import {
  BadRequestException,
  Injectable,
  Logger,
  NotFoundException,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { CreateProductDto } from './dto/create-product.dto';
import { QueryProductsDto } from './dto/query-products.dto';
import { UpdateProductDto } from './dto/update-product.dto';
import { UpdateStockDto } from './dto/update-stock.dto';
import { Product } from './entities/product.entity';
import { RedisService } from 'src/redis/redis.service';
import { ProductStatsDto } from './dto/product-stats.dto';
import {
  MovementType,
  StockMovement,
} from './entities/stock-movements/stock-movements.entity';

export interface PaginatedProducts {
  data: Product[];
  total: number;
  page: number;
  limit: number;
  totalPages: number;
}

const LIMIT = 5;

const SORT_COLUMN_WHITELIST: Record<string, string> = {
  name: 'product.name',
  price: 'product.price',
  stock_quantity: 'product.stockQuantity',
  created_at: 'product.createdAt',
};

@Injectable()
export class ProductsService {
  private readonly logger = new Logger(ProductsService.name);

  constructor(
    @InjectRepository(Product)
    private readonly productsRepository: Repository<Product>,
    private readonly redisService: RedisService,
    @InjectRepository(StockMovement)
    private readonly stockMovementsRepository: Repository<StockMovement>,
  ) {}

  // Public: Liste avec search, filters et pagination
  async findAll(query: QueryProductsDto): Promise<PaginatedProducts> {
    const cacheKey = `products:list:${JSON.stringify(
      Object.fromEntries(
        Object.entries(query)
          .filter(([, v]) => v !== undefined)
          .sort(([a], [b]) => a.localeCompare(b)),
      ),
    )}`;
    const cached = await this.redisService.get<PaginatedProducts>(cacheKey);
    if (cached) return cached;
    const {
      page = 1,
      limit = LIMIT,
      search,
      minPrice,
      maxPrice,
      available,
      lowStock,
      sortBy = 'created_at',
      order = 'DESC',
    } = query;

    const queryBuilder = this.productsRepository.createQueryBuilder('product');

    // Search dans name + description
    if (search) {
      queryBuilder.andWhere(
        '(product.name ILIKE :search OR product.description ILIKE :search)',
        { search: `%${search}%` },
      );
    }

    // Filtres prix
    if (minPrice !== undefined) {
      queryBuilder.andWhere('product.price >= :minPrice', { minPrice });
    }
    if (maxPrice !== undefined) {
      queryBuilder.andWhere('product.price <= :maxPrice', { maxPrice });
    }

    // Filtre disponibilité
    if (available !== undefined) {
      queryBuilder.andWhere('product.is_available = :available', {
        available: available === 'true',
      });
    }

    // Filtre stock faible
    if (lowStock) {
      queryBuilder.andWhere(
        'product.stock_quantity <= product.stock_alert_threshold',
      );
    }

    // Tri
    const sortColumn = SORT_COLUMN_WHITELIST[sortBy ?? 'created_at'] ?? 'product.createdAt';
    queryBuilder
      .orderBy(sortColumn, order)
      .addOrderBy('product.id', 'ASC');
    // Pagination
    const skip = (page - 1) * limit;
    queryBuilder.skip(skip).take(limit);

    const [data, total] = await queryBuilder.getManyAndCount();

    const result: PaginatedProducts = {
      data,
      total,
      page,
      limit,
      totalPages: Math.ceil(total / limit),
    };

    await this.redisService.set(cacheKey, result, 300); // 5 min
    return result;
  }

  // Admin: Liste tous (sans pagination par défaut)
  async findAllAdmin(): Promise<Product[]> {
    const cacheKey = 'products:admin';
    const cached = await this.redisService.get<Product[]>(cacheKey);
    if (cached) return cached;

    const result = await this.productsRepository.find({
      order: { createdAt: 'DESC' },
    });

    await this.redisService.set(cacheKey, result, 300); // 5 min
    return result;
  }

  async findOne(id: string): Promise<Product> {
    const cacheKey = `product:${id}`;
    const cached = await this.redisService.get<Product>(cacheKey);
    if (cached) return cached;

    const product = await this.productsRepository.findOne({
      where: { id },
    });

    if (!product) {
      throw new NotFoundException(`Produit avec ID ${id} introuvable`);
    }

    await this.redisService.set(cacheKey, product, 600); // 10 min
    return product;
  }

  async create(createProductDto: CreateProductDto): Promise<Product> {
    const product = this.productsRepository.create(createProductDto);
    const saved = await this.productsRepository.save(product);
    this.logger.log(`Produit créé: "${saved.name}" (ID: ${saved.id})`);

    if (saved.stockQuantity > 0) {
      await this.stockMovementsRepository.save({
        productId: saved.id,
        movementType: 'IN' as MovementType,
        quantity: saved.stockQuantity,
        previousQuantity: 0,
        newQuantity: saved.stockQuantity,
        reason: 'Stock initial à la création',
      });
    }

    await Promise.all([
      this.redisService.del('products:admin'),
      this.redisService.del('products:low_stock'),
      this.redisService.del('products:stats'),
    ]);

    return saved;
  }

  async update(
    id: string,
    updateProductDto: UpdateProductDto,
  ): Promise<Product> {
    await this.findOne(id); // Vérifier existence

    await this.productsRepository.update(id, updateProductDto);

    await Promise.all([
      this.redisService.del(`product:${id}`),
      this.redisService.del('products:admin'),
      this.redisService.del('products:low_stock'),
      this.redisService.del('products:stats'),
    ]);

    return this.findOne(id);
  }

  async remove(id: string): Promise<{ message: string }> {
    const product = await this.findOne(id);

    // Soft delete
    await this.productsRepository.update(id, { isAvailable: false });
    this.logger.log(`Produit désactivé: "${product.name}" (ID: ${id})`);

    await Promise.all([
      this.redisService.del(`product:${id}`),
      this.redisService.del('products:admin'),
      this.redisService.del('products:low_stock'),
      this.redisService.del('products:stats'),
    ]);

    return {
      message: `Produit "${product.name}" désactivé avec succès`,
    };
  }

  // Gestion Stock
  async updateStock(
    id: string,
    updateStockDto: UpdateStockDto,
    createdById: string,
  ): Promise<Product> {
    const product = await this.findOne(id);
    const { quantity, operation, reason } = updateStockDto;

    let newStock: number;
    let movementType: MovementType;

    switch (operation) {
      case 'SET':
        newStock = quantity;
        movementType = 'ADJUSTMENT';
        break;

      case 'ADD':
        newStock = product.stockQuantity + quantity;
        movementType = 'IN';
        break;

      case 'SUBTRACT':
        newStock = product.stockQuantity - quantity;
        if (newStock < 0) {
          throw new BadRequestException(
            `Stock insuffisant. Stock actuel: ${product.stockQuantity}, demandé: ${quantity}`,
          );
        }
        movementType = 'OUT';
        break;

      default:
        throw new BadRequestException('Opération invalide');
    }

    await this.productsRepository.manager.transaction(async (manager) => {
      await manager.update(Product, id, { stockQuantity: newStock });

      await manager.save(StockMovement, {
        productId: id,
        movementType,
        quantity,
        previousQuantity: product.stockQuantity,
        newQuantity: newStock,
        reason,
        createdById,
      });
    });

    this.logger.log(
      `Stock mis à jour: produit ${id} - ${operation} ${quantity} → stock: ${newStock}`,
    );

    await Promise.all([
      this.redisService.del(`product:${id}`),
      this.redisService.del('products:admin'),
      this.redisService.del('products:low_stock'),
      this.redisService.del('products:stats'),
    ]);
    return this.findOne(id);
  }

  // Helper: Produits stock faible
  async findLowStock(): Promise<Product[]> {
    const cacheKey = 'products:low_stock';
    const cached = await this.redisService.get<Product[]>(cacheKey);
    if (cached) return cached;

    const result = await this.productsRepository
      .createQueryBuilder('product')
      .where('product.stockQuantity <= product.stockAlertThreshold')
      .andWhere('product.isAvailable = :available', { available: true })
      .orderBy('product.stockQuantity', 'ASC')
      .getMany();

    await this.redisService.set(cacheKey, result, 120); // 2 min (données sensibles)
    return result;
  }

  // Helper: Vérifier stock disponible
  async checkStockAvailable(
    productId: string,
    quantity: number,
  ): Promise<boolean> {
    const product = await this.findOne(productId);
    return product.stockQuantity >= quantity && product.isAvailable;
  }

  // À ajouter dans products.service.ts

  async getStats(): Promise<ProductStatsDto> {
    const cacheKey = 'products:stats';
    const cached = await this.redisService.get<ProductStatsDto>(cacheKey);
    if (cached) return cached;

    const [totalItems, lowStockItems, totalValueResult] = await Promise.all([
      // Total produits disponibles
      this.productsRepository.count({
        where: { isAvailable: true },
      }),

      // Produits en stock faible
      this.productsRepository
        .createQueryBuilder('product')
        .where('product.stock_quantity <= product.stock_alert_threshold')
        .andWhere('product.is_available = :available', { available: true })
        .getCount(),

      // Valeur totale = SUM(stock_quantity * price)
      this.productsRepository
        .createQueryBuilder('product')
        .select('SUM(product.stock_quantity * product.price)', 'totalValue')
        .where('product.is_available = :available', { available: true })
        .getRawOne<{ totalValue: string }>(),
    ]);

    const result: ProductStatsDto = {
      totalItems,
      lowStockCount: lowStockItems,
      totalValue: parseFloat(totalValueResult?.totalValue ?? '0'),
    };

    await this.redisService.set(cacheKey, result, 120); // 2 min
    return result;
  }

  async findStockMovements(productId: string): Promise<StockMovement[]> {
    return this.stockMovementsRepository.find({
      where: { productId },
      relations: ['createdBy'],
      order: { createdAt: 'DESC' },
      take: 50,
    });
  }
}
