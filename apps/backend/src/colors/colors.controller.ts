import {
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  HttpStatus,
  Param,
  Patch,
  Post,
} from '@nestjs/common';
import { ColorsService, ColorWithCount, PublicColor } from './colors.service';
import { CreateColorDto } from './dto/create-color.dto';
import { UpdateColorDto } from './dto/update-color.dto';
import { Color } from './entities/color.entity';
import { Public } from '../auth/decorators/public.decorator';
import { Roles } from '../auth/decorators/roles.decorator';
import { Role } from '../users/entities/user.entity';

// ========================================
// ROUTE PUBLIQUE (Frontend Client, Admin)
// ========================================
@Controller('colors')
export class ColorsPublicController {
  constructor(private readonly colorsService: ColorsService) {}

  // Seule source de la liste des couleurs, avec leur code hexadécimal
  @Public()
  @Get()
  findAll(): Promise<PublicColor[]> {
    return this.colorsService.findAllPublic();
  }
}

// ========================================
// ROUTES ADMIN (Backoffice)
// ========================================
@Controller('admin/colors')
@Roles(Role.ADMIN)
export class ColorsAdminController {
  constructor(private readonly colorsService: ColorsService) {}

  @Get()
  findAll(): Promise<ColorWithCount[]> {
    return this.colorsService.findAll();
  }

  @Get(':id')
  findOne(@Param('id') id: string): Promise<Color> {
    return this.colorsService.findOne(id);
  }

  @Post()
  @HttpCode(HttpStatus.CREATED)
  create(@Body() dto: CreateColorDto): Promise<Color> {
    return this.colorsService.create(dto);
  }

  @Patch(':id/activate')
  activate(@Param('id') id: string): Promise<Color> {
    return this.colorsService.activate(id);
  }

  @Patch(':id')
  update(@Param('id') id: string, @Body() dto: UpdateColorDto): Promise<Color> {
    return this.colorsService.update(id, dto);
  }

  @Delete(':id')
  @HttpCode(HttpStatus.OK)
  remove(@Param('id') id: string): Promise<{ message: string }> {
    return this.colorsService.remove(id);
  }
}
