import {
  Controller,
  Get,
  Post,
  Patch,
  Delete,
  Body,
  Param,
  Query,
  HttpCode,
  HttpStatus,
} from '@nestjs/common';
import { ProductsService, PaginatedProducts } from './products.service';
import { CreateProductDto } from './dto/create-product.dto';
import { UpdateProductDto } from './dto/update-product.dto';
import { UpdateStockDto } from './dto/update-stock.dto';
import { CreateUnitDto } from './dto/unit.dto';
import { QueryProductsDto } from './dto/query-products.dto';
import { Product } from './entities/product.entity';
import { Roles } from '../auth/decorators/roles.decorator';
import { Role } from '../users/entities/user.entity';
import { ProductStatsDto } from './dto/product-stats.dto';
import { StockMovement } from './entities/stock-movements/stock-movements.entity';
import { CurrentUser } from 'src/common/decorators/current-user.decorator';
import { ApiCreatedResponse, ApiExtraModels, ApiOkResponse, getSchemaPath } from '@nestjs/swagger';
import { MessageDto } from '../common/dto/common.response.dto';
import { PaginatedProductsDto, ProductDto, StockMovementDto } from './dto/product.response.dto';

// ========================================
// ROUTES ADMIN (Backoffice)
// ========================================
@ApiExtraModels(PaginatedProductsDto, ProductDto)
@Controller('admin/products')
@Roles(Role.ADMIN)
export class ProductsAdminController {
  constructor(private readonly productsService: ProductsService) {}

  @Get('units')
  @ApiOkResponse({ type: [String] })
  async listUnits(): Promise<string[]> {
    return this.productsService.listUnits();
  }

  @Post('units')
  @ApiCreatedResponse({ type: [String] })
  async addUnit(@Body() dto: CreateUnitDto): Promise<string[]> {
    return this.productsService.addUnit(dto.name);
  }

  @Delete('units/:unit')
  @ApiOkResponse({ type: [String] })
  async removeUnit(@Param('unit') unit: string): Promise<string[]> {
    return this.productsService.removeUnit(unit);
  }

  @Get()
  @ApiOkResponse({
    schema: {
      oneOf: [
        { $ref: getSchemaPath(PaginatedProductsDto) },
        { type: 'array', items: { $ref: getSchemaPath(ProductDto) } },
      ],
    },
  })
  async findAll(
    @Query() query: QueryProductsDto,
  ): Promise<PaginatedProducts | Product[]> {
    // Si query params, utiliser pagination/filtres
    if (Object.keys(query).length > 0) {
      return this.productsService.findAll(query);
    }
    // Sinon, liste simple
    return this.productsService.findAllAdmin();
  }

  @Get('low-stock')
  @ApiOkResponse({ type: [ProductDto] })
  async findLowStock(): Promise<Product[]> {
    return this.productsService.findLowStock();
  }

  @Post()
  @HttpCode(HttpStatus.CREATED)
  @ApiCreatedResponse({ type: ProductDto })
  async create(@Body() createProductDto: CreateProductDto): Promise<Product> {
    return this.productsService.create(createProductDto);
  }

  @Get('stats')
  @ApiOkResponse({ type: ProductStatsDto })
  async getStats(): Promise<ProductStatsDto> {
    return this.productsService.getStats();
  }

  @Get(':id')
  @ApiOkResponse({ type: ProductDto })
  async findOne(@Param('id') id: string): Promise<Product> {
    return this.productsService.findOne(id);
  }

  @Get(':id/movements')
  @ApiOkResponse({ type: [StockMovementDto] })
  async getStockMovements(@Param('id') id: string): Promise<StockMovement[]> {
    return this.productsService.findStockMovements(id);
  }

  @Patch(':id')
  @ApiOkResponse({ type: ProductDto })
  async update(
    @Param('id') id: string,
    @Body() updateProductDto: UpdateProductDto,
  ): Promise<Product> {
    return this.productsService.update(id, updateProductDto);
  }

  @Patch(':id/stock')
  @ApiOkResponse({ type: ProductDto })
  async updateStock(
    @Param('id') id: string,
    @Body() updateStockDto: UpdateStockDto,
    @CurrentUser('id') userId: string,
  ): Promise<Product> {
    return this.productsService.updateStock(id ?? null, updateStockDto, userId);
  }

  @Delete(':id')
  @HttpCode(HttpStatus.OK)
  @ApiOkResponse({ type: MessageDto })
  async remove(@Param('id') id: string): Promise<{ message: string }> {
    return this.productsService.remove(id);
  }
}
