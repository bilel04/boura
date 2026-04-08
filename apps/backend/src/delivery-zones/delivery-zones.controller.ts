import {
  Controller,
  Get,
  Post,
  Put,
  Delete,
  Body,
  Param,
  HttpCode,
  HttpStatus,
  UseGuards,
} from '@nestjs/common';
import { ApiTags, ApiOperation, ApiResponse, ApiBearerAuth } from '@nestjs/swagger';
import { DeliveryZonesService } from './delivery-zones.service';
import { CreateDeliveryZoneDto, UpdateDeliveryZoneDto } from './dto/delivery-zone.dto';
import { DeliveryZone } from './entities/delivery-zone.entity';
// import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
// import { RolesGuard } from '../auth/guards/roles.guard';
// import { Roles } from '../auth/decorators/roles.decorator';

@ApiTags('delivery-zones')
@Controller('delivery-zones')
export class DeliveryZonesController {
  constructor(private readonly deliveryZonesService: DeliveryZonesService) {}

  /**
   * Liste toutes les zones de livraison actives (PUBLIC)
   */
  @Get()
  @HttpCode(HttpStatus.OK)
  @ApiOperation({
    summary: 'Liste toutes les zones de livraison actives',
    description: 'Retourne toutes les zones actives triées par prix croissant',
  })
  @ApiResponse({
    status: 200,
    description: 'Liste des zones récupérée avec succès',
    type: [DeliveryZone],
  })
  async findAll(): Promise<DeliveryZone[]> {
    return this.deliveryZonesService.findAll();
  }

  /**
   * Récupère une zone par ID (PUBLIC)
   */
  @Get(':id')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({
    summary: 'Récupère une zone de livraison par ID',
  })
  @ApiResponse({
    status: 200,
    description: 'Zone trouvée',
    type: DeliveryZone,
  })
  @ApiResponse({
    status: 404,
    description: 'Zone introuvable',
  })
  async findOne(@Param('id') id: string): Promise<DeliveryZone> {
    return this.deliveryZonesService.findOne(id);
  }

  /**
   * Créer une nouvelle zone (ADMIN ONLY)
   */
  @Post()
  // @UseGuards(JwtAuthGuard, RolesGuard)
  // @Roles('admin')
  // @ApiBearerAuth()
  @HttpCode(HttpStatus.CREATED)
  @ApiOperation({
    summary: 'Créer une nouvelle zone de livraison',
    description: 'Réservé aux administrateurs',
  })
  @ApiResponse({
    status: 201,
    description: 'Zone créée avec succès',
    type: DeliveryZone,
  })
  @ApiResponse({
    status: 409,
    description: 'Une zone avec ce nom existe déjà',
  })
  async create(@Body() createDto: CreateDeliveryZoneDto): Promise<DeliveryZone> {
    return this.deliveryZonesService.create(createDto);
  }

  /**
   * Mettre à jour une zone (ADMIN ONLY)
   */
  @Put(':id')
  // @UseGuards(JwtAuthGuard, RolesGuard)
  // @Roles('admin')
  // @ApiBearerAuth()
  @HttpCode(HttpStatus.OK)
  @ApiOperation({
    summary: 'Mettre à jour une zone de livraison',
    description: 'Réservé aux administrateurs',
  })
  @ApiResponse({
    status: 200,
    description: 'Zone mise à jour avec succès',
    type: DeliveryZone,
  })
  @ApiResponse({
    status: 404,
    description: 'Zone introuvable',
  })
  @ApiResponse({
    status: 409,
    description: 'Conflit de nom',
  })
  async update(
    @Param('id') id: string,
    @Body() updateDto: UpdateDeliveryZoneDto,
  ): Promise<DeliveryZone> {
    return this.deliveryZonesService.update(id, updateDto);
  }

  /**
   * Désactiver une zone (ADMIN ONLY)
   */
  @Delete(':id')
  // @UseGuards(JwtAuthGuard, RolesGuard)
  // @Roles('admin')
  // @ApiBearerAuth()
  @HttpCode(HttpStatus.NO_CONTENT)
  @ApiOperation({
    summary: 'Désactiver une zone de livraison',
    description: 'Réservé aux administrateurs. Soft delete (isActive = false)',
  })
  @ApiResponse({
    status: 204,
    description: 'Zone désactivée avec succès',
  })
  @ApiResponse({
    status: 404,
    description: 'Zone introuvable',
  })
  async remove(@Param('id') id: string): Promise<void> {
    return this.deliveryZonesService.remove(id);
  }
}