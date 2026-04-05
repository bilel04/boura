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
import { BouquetsService } from './bouquets.service';
import { CreateBouquetDto } from './dto/create-bouquet.dto';
import { UpdateBouquetDto } from './dto/update-bouquet.dto';
import { AddCompositionDto } from './dto/add-composition.dto';
import { Bouquet } from './entities/bouquet.entity';
import { BouquetComposition } from './entities/bouquet-composition.entity';
import { Public } from '../auth/decorators/public.decorator';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import { RolesGuard } from '../auth/guards/roles.guard';
import { Roles } from '../auth/decorators/roles.decorator';
import { Role } from '../users/entities/user.entity';

// ========================================
// ROUTES PUBLIQUES (Frontend Client)
// ========================================
@Controller('bouquets')
export class BouquetsPublicController {
  constructor(private readonly bouquetsService: BouquetsService) {}

  @Public()
  @Get()
  async findAll(@Query('category') categorySlug?: string): Promise<Bouquet[]> {
    return this.bouquetsService.findAllPublic(categorySlug);
  }

  @Public()
  @Get('featured')
  async findFeatured(): Promise<Bouquet[]> {
    return this.bouquetsService.findFeatured();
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
  async findAll(): Promise<Bouquet[]> {
    return this.bouquetsService.findAll();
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
