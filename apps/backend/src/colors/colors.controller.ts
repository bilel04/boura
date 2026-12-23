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
import { ApiCreatedResponse, ApiOkResponse } from '@nestjs/swagger';
import { MessageDto } from '../common/dto/common.response.dto';
import { ColorDto, ColorWithCountDto, PublicColorDto } from './dto/color.response.dto';

// ========================================
// ROUTE PUBLIQUE (Frontend Client, Admin)
// ========================================
@Controller('colors')
export class ColorsPublicController {
  constructor(private readonly colorsService: ColorsService) {}

  // Seule source de la liste des couleurs, avec leur code hexadécimal
  @Public()
  @Get()
  @ApiOkResponse({ type: [PublicColorDto] })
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
  @ApiOkResponse({ type: [ColorWithCountDto] })
  findAll(): Promise<ColorWithCount[]> {
    return this.colorsService.findAll();
  }

  @Get(':id')
  @ApiOkResponse({ type: ColorDto })
  findOne(@Param('id') id: string): Promise<Color> {
    return this.colorsService.findOne(id);
  }

  @Post()
  @HttpCode(HttpStatus.CREATED)
  @ApiCreatedResponse({ type: ColorDto })
  create(@Body() dto: CreateColorDto): Promise<Color> {
    return this.colorsService.create(dto);
  }

  @Patch(':id/activate')
  @ApiOkResponse({ type: ColorDto })
  activate(@Param('id') id: string): Promise<Color> {
    return this.colorsService.activate(id);
  }

  @Patch(':id')
  @ApiOkResponse({ type: ColorDto })
  update(@Param('id') id: string, @Body() dto: UpdateColorDto): Promise<Color> {
    return this.colorsService.update(id, dto);
  }

  @Delete(':id')
  @HttpCode(HttpStatus.OK)
  @ApiOkResponse({ type: MessageDto })
  remove(@Param('id') id: string): Promise<{ message: string }> {
    return this.colorsService.remove(id);
  }
}
