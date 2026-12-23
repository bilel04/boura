import {
  Controller,
  Get,
  Post,
  Patch,
  Delete,
  Body,
  Param,
  HttpCode,
  HttpStatus,
} from '@nestjs/common';
import { CategoriesService } from './categories.service';
import { CreateCategoryDto } from './dto/create-category.dto';
import { UpdateCategoryDto } from './dto/update-category.dto';
import { Category } from './entities/category.entity';
import {
  CategoryWithCountDto,
  PublicCategoryDto,
  BouquetSummaryDto,
  DeactivateCheckDto,
} from './dto/category-response.dto';
import { Public } from '../auth/decorators/public.decorator';
import { Roles } from '../auth/decorators/roles.decorator';
import { Role } from '../users/entities/user.entity';
import { ApiCreatedResponse, ApiOkResponse } from '@nestjs/swagger';
import { MessageDto } from '../common/dto/common.response.dto';
import { CategoryDto } from './dto/category-response.dto';

// ========================================
// ROUTES PUBLIQUES (Frontend Client)
// ========================================
@Controller('categories')
export class CategoriesPublicController {
  constructor(private readonly categoriesService: CategoriesService) {}

  @Public()
  @Get()
  @ApiOkResponse({ type: [PublicCategoryDto] })
  async findAll(): Promise<PublicCategoryDto[]> {
    return this.categoriesService.findAllPublic();
  }

  @Public()
  @Get(':slug')
  @ApiOkResponse({ type: CategoryDto })
  async findBySlug(@Param('slug') slug: string): Promise<Category> {
    return this.categoriesService.findBySlug(slug);
  }
}

// ========================================
// ROUTES ADMIN (Backoffice)
// ========================================
@Controller('admin/categories')
@Roles(Role.ADMIN)
export class CategoriesAdminController {
  constructor(private readonly categoriesService: CategoriesService) {}

  @Get()
  @ApiOkResponse({ type: [CategoryWithCountDto] })
  async findAll(): Promise<CategoryWithCountDto[]> {
    return this.categoriesService.findAll();
  }

  @Get(':id')
  @ApiOkResponse({ type: CategoryDto })
  async findOne(@Param('id') id: string): Promise<Category> {
    return this.categoriesService.findOne(id);
  }

  @Get(':id/bouquets')
  @ApiOkResponse({ type: [BouquetSummaryDto] })
  async findBouquets(@Param('id') id: string): Promise<BouquetSummaryDto[]> {
    return this.categoriesService.findBouquetsByCategory(id);
  }

  @Get(':id/deactivate-check')
  @ApiOkResponse({ type: DeactivateCheckDto })
  async checkDeactivate(@Param('id') id: string): Promise<DeactivateCheckDto> {
    return this.categoriesService.checkDeactivate(id);
  }

  @Patch(':id/activate')
  @ApiOkResponse({ type: CategoryDto })
  async activate(@Param('id') id: string): Promise<Category> {
    return this.categoriesService.activate(id);
  }

  @Post()
  @HttpCode(HttpStatus.CREATED)
  @ApiCreatedResponse({ type: CategoryDto })
  async create(@Body() createCategoryDto: CreateCategoryDto): Promise<Category> {
    return this.categoriesService.create(createCategoryDto);
  }

  @Patch(':id')
  @ApiOkResponse({ type: CategoryDto })
  async update(
    @Param('id') id: string,
    @Body() updateCategoryDto: UpdateCategoryDto,
  ): Promise<Category> {
    return this.categoriesService.update(id, updateCategoryDto);
  }

  @Delete(':id')
  @HttpCode(HttpStatus.OK)
  @ApiOkResponse({ type: MessageDto })
  async remove(@Param('id') id: string): Promise<{ message: string }> {
    return this.categoriesService.remove(id);
  }
}
