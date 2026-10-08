import {
  Controller,
  Get,
  Post,
  Patch,
  Delete,
  Body,
  Param,
  Query,
  UseGuards,
  HttpCode,
  HttpStatus,
} from '@nestjs/common';
import {
  BouquetsService,
  BOUQUET_SORT_OPTIONS,
  BouquetFilters,
  BouquetSortBy,
} from './bouquets.service';
import { parsePriceRanges } from './effective-price';
import { MAX_PAGE_SIZE, positiveInt } from './pagination';
import { CreateBouquetDto } from './dto/create-bouquet.dto';
import { UpdateBouquetDto } from './dto/update-bouquet.dto';
import { AddCompositionDto } from './dto/add-composition.dto';
import { Bouquet, BouquetStatus } from './entities/bouquet.entity';
import { BouquetComposition } from './entities/bouquet-composition.entity';
import { Public } from '../auth/decorators/public.decorator';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import { RolesGuard } from '../auth/guards/roles.guard';
import { Roles } from '../auth/decorators/roles.decorator';
import { Role } from '../users/entities/user.entity';
import { ApiQuery } from '@nestjs/swagger/dist/decorators/api-query.decorator';
import { ApiOperation } from '@nestjs/swagger/dist/decorators/api-operation.decorator';

// Slugs de couleurs de la query string (`colors[]=rose`), sans doublons ni valeurs vides.
// Un slug inconnu ne correspond à aucun bouquet, il n'est pas une erreur : la liste
// des couleurs est gérée dans l'admin et peut changer sous un lien déjà partagé.
function parseColorSlugs(raw?: string | string[]): string[] {
  if (raw === undefined) return [];
  return [...new Set([raw].flat().filter((slug) => slug.length > 0))];
}

// Filtres de la query string, lus de la même façon pour la liste et les facettes
function parseFilters(
  search?: string,
  categories?: string | string[],
  minPrice?: number,
  maxPrice?: number,
  priceRanges?: string | string[],
  deliverableToday?: string,
  colors?: string | string[],
): BouquetFilters {
  return {
    search,
    categories: categories ? [categories].flat() : undefined,
    minPrice: minPrice ? Number(minPrice) : undefined,
    maxPrice: maxPrice ? Number(maxPrice) : undefined,
    priceRanges: parsePriceRanges(priceRanges),
    deliverableToday: deliverableToday === 'true' ? true : undefined,
    colors: parseColorSlugs(colors),
  };
}

// ========================================
// ROUTES PUBLIQUES (Frontend Client)
// ========================================
@Controller('bouquets')
export class BouquetsPublicController {
  constructor(private readonly bouquetsService: BouquetsService) {}

  /*   @Public()
  @Get()
  async findAll(@Query('category') categorySlug?: string): Promise<Bouquet[]> {
    return this.bouquetsService.findAllPublic(categorySlug);
  }
 */

  @Public()
  @Get()
  @ApiOperation({ summary: 'Liste bouquets avec filtres et pagination' })
  @ApiQuery({ name: 'page', required: false, type: Number })
  @ApiQuery({ name: 'limit', required: false, type: Number })
  @ApiQuery({ name: 'search', required: false, type: String })
  @ApiQuery({
    name: 'categories',
    required: false,
    isArray: true,
    type: String,
  })
  @ApiQuery({ name: 'minPrice', required: false, type: Number })
  @ApiQuery({ name: 'maxPrice', required: false, type: Number })
  @ApiQuery({
    name: 'priceRanges',
    required: false,
    isArray: true,
    type: String,
    description: 'Tranches "min-max" combinées en OU, bornes incluses : "0-60", "100-"',
  })
  @ApiQuery({
    name: 'deliverableToday',
    required: false,
    type: Boolean,
    description: "`true` : bouquets livrables le jour même (aucun après l'heure limite).",
  })
  @ApiQuery({
    name: 'colors',
    required: false,
    isArray: true,
    type: String,
    description:
      "Slugs de couleurs (GET /colors) combinés en OU : un bouquet qui porte au moins l'une d'elles.",
  })
  @ApiQuery({
    name: 'sortBy',
    required: false,
    enum: BOUQUET_SORT_OPTIONS,
    description:
      '`popular` : bouquets les plus commandés ; se comporte comme `newest` tant que les commandes sont trop peu nombreuses.',
  })
  async findAll(
    @Query('page') page: number = 1,
    @Query('limit') limit: number = 10,
    @Query('search') search?: string,
    @Query('categories') categories?: string[],
    @Query('minPrice') minPrice?: number,
    @Query('maxPrice') maxPrice?: number,
    @Query('sortBy') sortBy?: string,
    @Query('priceRanges') priceRanges?: string | string[],
    @Query('deliverableToday') deliverableToday?: string,
    @Query('colors') colors?: string | string[],
  ) {
    return this.bouquetsService.findAllPaginated({
      page: positiveInt(page, 1),
      limit: positiveInt(limit, 10, MAX_PAGE_SIZE),
      ...parseFilters(search, categories, minPrice, maxPrice, priceRanges, deliverableToday, colors),
      sortBy: (BOUQUET_SORT_OPTIONS as readonly string[]).includes(sortBy ?? '')
        ? (sortBy as BouquetSortBy)
        : undefined,
    });
  }

  @Public()
  @Get('facets')
  @ApiOperation({
    summary: 'Compteurs par catégorie et par tranche de prix, pour les filtres de la liste',
    description:
      'Mêmes filtres que GET /bouquets. Le compteur d\'un groupe ignore le filtre de ce groupe et applique les autres.',
  })
  @ApiQuery({ name: 'search', required: false, type: String })
  @ApiQuery({ name: 'categories', required: false, isArray: true, type: String })
  @ApiQuery({ name: 'minPrice', required: false, type: Number })
  @ApiQuery({ name: 'maxPrice', required: false, type: Number })
  @ApiQuery({ name: 'priceRanges', required: false, isArray: true, type: String })
  @ApiQuery({ name: 'deliverableToday', required: false, type: Boolean })
  @ApiQuery({ name: 'colors', required: false, isArray: true, type: String })
  async getFacets(
    @Query('search') search?: string,
    @Query('categories') categories?: string[],
    @Query('minPrice') minPrice?: number,
    @Query('maxPrice') maxPrice?: number,
    @Query('priceRanges') priceRanges?: string | string[],
    @Query('deliverableToday') deliverableToday?: string,
    @Query('colors') colors?: string | string[],
  ) {
    return this.bouquetsService.getFacets(
      parseFilters(search, categories, minPrice, maxPrice, priceRanges, deliverableToday, colors),
    );
  }

  @Public()
  @Get('featured')
  async findFeatured(): Promise<Bouquet[]> {
    return this.bouquetsService.findFeatured();
  }

  @Public()
  @Get('slug/:slug')
  async findBySlug(@Param('slug') slug: string): Promise<Bouquet> {
    return this.bouquetsService.findBySlug(slug);
  }

  @Public()
  @Get(':id')
  async findOne(@Param('id') id: string): Promise<Bouquet> {
    return this.bouquetsService.findOne(id);
  }

  @Public()
  @Get(':id/availability')
  async checkAvailability(
    @Param('id') id: string,
  ): Promise<{ available: boolean }> {
    const available = await this.bouquetsService.checkAvailability(id);
    return { available };
  }

  @Public()
  @Get(':id/price')
  async calculatePrice(@Param('id') id: string): Promise<{ price: number }> {
    const price = await this.bouquetsService.calculatePrice(id);
    return { price };
  }
}

// ========================================
// ROUTES ADMIN (Backoffice)
// ========================================
@Controller('admin/bouquets')
@UseGuards(JwtAuthGuard, RolesGuard)
@Roles(Role.ADMIN)
export class BouquetsAdminController {
  constructor(private readonly bouquetsService: BouquetsService) {}

  @Get()
  async findAll(
    @Query('page') page: number = 1,
    @Query('limit') limit: number = 10,
    @Query('search') search?: string,
    @Query('status') status?: BouquetStatus,
    @Query('categoryId') categoryId?: string,
    @Query('sortBy') sortBy?: string,
    @Query('order') order?: 'ASC' | 'DESC',
  ) {
    return this.bouquetsService.findAllAdmin({
      page: positiveInt(page, 1),
      limit: positiveInt(limit, 10, MAX_PAGE_SIZE),
      search,
      status,
      categoryId,
      sortBy,
      order,
    });
  }

  @Get('search')
  @ApiOperation({ summary: 'Recherche bouquets pour autocomplete (admin)' })
  @ApiQuery({ name: 'q', required: true, type: String })
  @ApiQuery({ name: 'page', required: false, type: Number })
  @ApiQuery({ name: 'limit', required: false, type: Number })
  async search(
    @Query('q') q: string,
    @Query('page') page: number = 1,
    @Query('limit') limit: number = 10,
  ) {
    return this.bouquetsService.searchAdmin(
      q,
      positiveInt(page, 1),
      positiveInt(limit, 10, MAX_PAGE_SIZE),
    );
  }

  @Get(':id')
  async findOne(@Param('id') id: string): Promise<Bouquet> {
    return this.bouquetsService.findOne(id);
  }

  @Post()
  @HttpCode(HttpStatus.CREATED)
  async create(@Body() createBouquetDto: CreateBouquetDto): Promise<Bouquet> {
    return this.bouquetsService.create(createBouquetDto);
  }

  @Patch(':id')
  async update(
    @Param('id') id: string,
    @Body() updateBouquetDto: UpdateBouquetDto,
  ): Promise<Bouquet> {
    return this.bouquetsService.update(id, updateBouquetDto);
  }

  @Delete(':id')
  @HttpCode(HttpStatus.OK)
  async remove(@Param('id') id: string): Promise<{ message: string }> {
    return this.bouquetsService.remove(id);
  }

  // Gestion Compositions
  @Post(':id/compositions')
  @HttpCode(HttpStatus.CREATED)
  async addComposition(
    @Param('id') id: string,
    @Body() addCompositionDto: AddCompositionDto,
  ): Promise<BouquetComposition> {
    return this.bouquetsService.addComposition(id, addCompositionDto);
  }

  @Delete(':id/compositions/:productId')
  @HttpCode(HttpStatus.OK)
  async removeComposition(
    @Param('id') id: string,
    @Param('productId') productId: string,
  ): Promise<{ message: string }> {
    return this.bouquetsService.removeComposition(id, productId);
  }
}
