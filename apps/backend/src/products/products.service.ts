import {
  BadRequestException,
  Injectable,
  Logger,
  NotFoundException,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { DataSource, EntityManager, In, Repository } from 'typeorm';
import { CreateProductDto } from './dto/create-product.dto';
import { QueryProductsDto } from './dto/query-products.dto';
import { UpdateProductDto } from './dto/update-product.dto';
import { UpdateStockDto } from './dto/update-stock.dto';
import { Product } from './entities/product.entity';
import { ProductStatsDto } from './dto/product-stats.dto';
import { StockMovement } from './entities/stock-movements/stock-movements.entity';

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
import { StockService } from '../stock/stock.service';
import { Setting } from '../settings/entities/setting.entity';
import { parseUnits, serializeUnits, storedNames, unitKey, UNITS_KEY } from './units';

@Injectable()
export class ProductsService {
  private readonly logger = new Logger(ProductsService.name);

  constructor(
    @InjectRepository(Product)
    private readonly productsRepository: Repository<Product>,
    @InjectRepository(StockMovement)
    private readonly stockMovementsRepository: Repository<StockMovement>,
    private readonly dataSource: DataSource,
    private readonly stock: StockService,
  ) {}

  // Public: Liste avec search, filters et pagination
  async findAll(query: QueryProductsDto): Promise<PaginatedProducts> {
    const {
      page = 1,
      limit = LIMIT,
      search,
      minPrice,
      maxPrice,
      available,
      lowStock,
      stockStatus,
      unit,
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

    if (unit) {
      // Anciens noms anglais encore possibles sur de vieux produits
      const aliases: Record<string, string> = { TIGE: 'STEM', BOUQUET: 'BUNCH' };
      const name = unit.toUpperCase();
      // La casse est ramenée par la base des deux côtés : JS et PostgreSQL ne traitent pas les accents pareil
      queryBuilder.andWhere('UPPER(product.unit) IN (UPPER(:unit), UPPER(:alias))', {
        unit,
        alias: aliases[name] ?? unit,
      });
    }
    if (stockStatus === 'out_of_stock') {
      queryBuilder.andWhere('product.stock_quantity = 0');
    } else if (stockStatus === 'low_stock') {
      queryBuilder.andWhere('product.stock_quantity > 0 AND product.stock_quantity <= product.stock_alert_threshold');
    } else if (lowStock) {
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

    return result;
  }

  // Admin: Liste tous (sans pagination par défaut)
  async findAllAdmin(): Promise<Product[]> {
    const result = await this.productsRepository.find({
      order: { createdAt: 'DESC' },
    });

    return result;
  }

  async findOne(id: string): Promise<Product> {
    const product = await this.productsRepository.findOne({
      where: { id },
    });

    if (!product) {
      throw new NotFoundException(`Produit avec ID ${id} introuvable`);
    }

    return product;
  }

  async listUnits(manager: EntityManager = this.dataSource.manager): Promise<string[]> {
    const row = await manager.getRepository(Setting).findOneBy({ key: UNITS_KEY });
    return parseUnits(row?.value);
  }

  async addUnit(name: string): Promise<string[]> {
    return this.editUnits((units) => {
      if (units.some((unit) => unitKey(unit) === unitKey(name))) {
        throw new BadRequestException('Cette unité existe déjà');
      }
      return [...units, name];
    });
  }

  async removeUnit(name: string): Promise<string[]> {
    return this.editUnits(async (units, manager) => {
      if (!units.includes(name)) throw new NotFoundException('Unité introuvable');
      if (units.length === 1) throw new BadRequestException('Gardez au moins une unité');
      const used = await manager.count(Product, { where: { unit: In(storedNames(name)) } });
      if (used > 0) {
        throw new BadRequestException(`Impossible de retirer cette unité : ${used} produit(s) l’utilisent`);
      }
      return units.filter((unit) => unit !== name);
    });
  }

  /** La liste tient sur une ligne : le verrou évite que deux modifications s'écrasent. */
  private async editUnits(
    change: (units: string[], manager: EntityManager) => string[] | Promise<string[]>,
  ): Promise<string[]> {
    return this.dataSource.transaction(async (manager) => {
      await manager.query('SELECT pg_advisory_xact_lock(hashtext($1))', [UNITS_KEY]);
      const units = await change(await this.listUnits(manager), manager);
      await manager.getRepository(Setting).upsert({ key: UNITS_KEY, value: serializeUnits(units) }, ['key']);
      return units;
    });
  }

  /**
   * La liste des unités, figée jusqu'à la fin de la transaction : le verrou partagé
   * laisse écrire les produits en parallèle, mais fait attendre un retrait d'unité.
   */
  private async lockUnits(manager: EntityManager, unit?: string): Promise<string[]> {
    await manager.query('SELECT pg_advisory_xact_lock_shared(hashtext($1))', [UNITS_KEY]);
    const units = await this.listUnits(manager);
    if (unit && !units.includes(unit)) throw new BadRequestException('Unité inconnue');
    return units;
  }

  async create(createProductDto: CreateProductDto): Promise<Product> {
    if ((createProductDto.stockQuantity ?? 0) > createProductDto.maxStock) {
      throw new BadRequestException('Le stock initial dépasse le stock maximum');
    }
    return this.productsRepository.manager.transaction(async manager => {
      const units = await this.lockUnits(manager, createProductDto.unit);
      const unit = createProductDto.unit ?? units[0];
      const product = manager.create(Product, { ...createProductDto, unit, description: createProductDto.description ?? '' });
      const saved = await manager.save(product);

      await this.stock.recordInitialStock(manager, saved);

      return saved;
    });
  }

  async update(
    id: string,
    updateProductDto: UpdateProductDto,
  ): Promise<Product> {
    const current = await this.findOne(id); // Vérifier existence
    const { unit } = updateProductDto;
    if (unit && unit !== current.unit) {
      await this.productsRepository.manager.transaction(async (manager) => {
        await this.lockUnits(manager, unit);
        await manager.update(Product, id, updateProductDto);
      });
    } else {
      await this.productsRepository.update(id, updateProductDto);
    }
    if (updateProductDto.stockAlertThreshold != null) await this.stock.syncBouquets(id);

    return this.findOne(id);
  }

  async remove(id: string): Promise<{ message: string }> {
    const product = await this.findOne(id);

    // Soft delete
    await this.productsRepository.update(id, { isAvailable: false });
    this.logger.log(`Produit désactivé: "${product.name}" (ID: ${id})`);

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
    const { quantity, operation } = updateStockDto;
    const newStock = await this.productsRepository.manager.transaction((manager) =>
      this.stock.adjust(manager, id, updateStockDto, createdById),
    );

    this.logger.log(
      `Stock mis à jour: produit ${id} - ${operation} ${quantity} → stock: ${newStock}`,
    );

    await this.stock.syncBouquets(id);

    return this.findOne(id);
  }

  // Helper: Produits stock faible
  async findLowStock(): Promise<Product[]> {
    const result = await this.productsRepository
      .createQueryBuilder('product')
      .where('product.stockQuantity <= product.stockAlertThreshold')
      .andWhere('product.isAvailable = :available', { available: true })
      .orderBy('product.stockQuantity', 'ASC')
      .getMany();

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
    const [row] = await this.dataSource.query<
      { total_items: string; low_stock_count: string; total_value: string }[]
    >(
      `SELECT
         COUNT(*) FILTER (WHERE is_available = true)                                              AS total_items,
         COUNT(*) FILTER (WHERE is_available = true AND stock_quantity <= stock_alert_threshold)  AS low_stock_count,
         COALESCE(SUM(stock_quantity * price) FILTER (WHERE is_available = true), 0)             AS total_value
       FROM products`,
    );

    const result: ProductStatsDto = {
      totalItems: Number.parseInt(row?.total_items ?? '0', 10),
      lowStockCount: Number.parseInt(row?.low_stock_count ?? '0', 10),
      totalValue: Number.parseFloat(row?.total_value ?? '0'),
    };

    return result;
  }

  async findStockMovements(productId: string): Promise<StockMovement[]> {
    const result = await this.stockMovementsRepository.find({
      where: { productId },
      relations: ['createdBy'],
      order: { createdAt: 'DESC', id: 'DESC' },
      take: 50,
    });

    return result;
  }
}
