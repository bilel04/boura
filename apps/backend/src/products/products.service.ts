import {
  BadRequestException,
  ConflictException,
  Injectable,
  Logger,
  NotFoundException,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { DataSource, Repository } from 'typeorm';
import { CreateProductDto } from './dto/create-product.dto';
import { QueryProductsDto } from './dto/query-products.dto';
import { UpdateProductDto } from './dto/update-product.dto';
import { UpdateStockDto } from './dto/update-stock.dto';
import { Product } from './entities/product.entity';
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
    @InjectRepository(StockMovement)
    private readonly stockMovementsRepository: Repository<StockMovement>,
    private readonly dataSource: DataSource,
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
      const aliases = { TIGE: 'STEM', BOUQUET: 'BUNCH', PIECE: 'PIECE', PAPIER: 'PAPIER' };
      queryBuilder.andWhere('UPPER(product.unit) IN (:...units)', { units: [...new Set([unit, aliases[unit]])] });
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

  async create(createProductDto: CreateProductDto): Promise<Product> {
    if ((createProductDto.stockQuantity ?? 0) > createProductDto.maxStock) {
      throw new BadRequestException('Le stock initial dépasse le stock maximum');
    }
    return this.productsRepository.manager.transaction(async manager => {
      const product = manager.create(Product, { ...createProductDto, description: createProductDto.description ?? '' });
      const saved = await manager.save(product);

      if (saved.stockQuantity > 0) {
        await manager.save(StockMovement, {
          productId: saved.id,
          movementType: 'IN',
          quantity: saved.stockQuantity,
          previousQuantity: 0,
          newQuantity: saved.stockQuantity,
          reason: 'Stock initial à la création',
        });
      }

      return saved;
    });
  }

  async update(
    id: string,
    updateProductDto: UpdateProductDto,
  ): Promise<Product> {
    await this.findOne(id); // Vérifier existence

    await this.productsRepository.update(id, updateProductDto);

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
    const { quantity, operation, reason, maxStock, stockAlertThreshold, price, expectedQuantity } = updateStockDto;
    const { product, newStock } = await this.productsRepository.manager.transaction(async (manager) => {
      const product = await manager.findOne(Product, {
        where: { id }, lock: { mode: 'pessimistic_write' },
      });
      if (!product) throw new NotFoundException(`Produit ${id} introuvable`);

      if (operation === 'SET' && expectedQuantity != null && expectedQuantity !== product.stockQuantity) {
        throw new ConflictException('Le stock a changé. Rouvrez le produit pour le mettre à jour.');
      }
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

      const ceiling = maxStock === undefined ? product.maxStock : maxStock;
      if (ceiling != null && newStock > ceiling && (operation !== 'SUBTRACT' || maxStock !== undefined)) {
        throw new BadRequestException(`Le stock maximum (${ceiling}) serait dépassé`);
      }

      await manager.update(Product, id, {
        stockQuantity: newStock,
        ...(maxStock !== undefined && { maxStock }),
        ...(stockAlertThreshold != null && { stockAlertThreshold }),
        ...(price != null && { price }),
      });

      if (newStock !== product.stockQuantity) {
        await manager.save(StockMovement, {
          productId: id,
          movementType,
          quantity: Math.abs(newStock - product.stockQuantity),
          previousQuantity: product.stockQuantity,
          newQuantity: newStock,
          reason,
          createdById,
        });
      }
      return { product, newStock };
    });

    this.logger.log(
      `Stock mis à jour: produit ${id} - ${operation} ${quantity} → stock: ${newStock}`,
    );

    if (newStock >= (stockAlertThreshold ?? product.stockAlertThreshold)) {
      await this.restoreBouquetsIfEligible(id);
    }

    return this.findOne(id);
  }

  private async restoreBouquetsIfEligible(productId: string): Promise<void> {
    // Une seule requête : bouquets out_of_stock avec ce produit ET tous leurs produits >= seuil
    const eligible = await this.dataSource.query<{ id: string }[]>(
      `SELECT DISTINCT b.id
       FROM bouquets b
       JOIN bouquet_compositions bc_target ON bc_target.bouquet_id = b.id
       WHERE bc_target.product_id = $1
         AND b.status = 'out_of_stock'
         AND NOT EXISTS (
           SELECT 1
           FROM bouquet_compositions bc
           JOIN products p ON p.id = bc.product_id
           WHERE bc.bouquet_id = b.id
             AND p.stock_quantity < p.stock_alert_threshold
         )`,
      [productId],
    );

    if (!eligible.length) return;

    const eligibleIds = eligible.map((r) => r.id);

    await this.dataSource.query(
      `UPDATE bouquets SET status = 'available' WHERE id = ANY($1::uuid[])`,
      [eligibleIds],
    );

    this.logger.log(
      `${eligibleIds.length} bouquet(s) remis AVAILABLE après réapprovisionnement produit ${productId}`,
    );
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
