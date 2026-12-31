import { Shop } from '../../common/shop';
import { IsString, IsNotEmpty, IsNumber, IsOptional, IsBoolean, Min, MaxLength, IsEnum } from 'class-validator';
import { ApiProperty } from '@nestjs/swagger';

export class CreateDeliveryZoneDto {
  @IsOptional()
  @IsEnum(Shop)
  @ApiProperty({ enum: Shop, enumName: 'Shop', required: false })
  shop?: Shop;

  @ApiProperty({
    description: 'Nom de la zone de livraison',
    example: 'Houmet souk',
  })
  @IsString()
  @IsNotEmpty({ message: 'Le nom de la zone est requis' })
  @MaxLength(100, { message: 'Le nom ne peut pas dépasser 100 caractères' })
  name!: string;

  @ApiProperty({
    description: 'Prix de livraison pour cette zone (en TND)',
    example: 10.00,
  })
  @IsNumber({ maxDecimalPlaces: 2 }, { message: 'Le prix doit être un nombre, à deux décimales au plus' })
  @Min(0, { message: 'Le prix ne peut pas être négatif' })
  price!: number;

  @ApiProperty({
    description: 'Description de la zone',
    example: 'Centre ville principal de Djerba',
    required: false,
  })
  @IsOptional()
  @IsString()
  @MaxLength(255, { message: 'La description ne peut pas dépasser 255 caractères' })
  description?: string;

  @ApiProperty({
    description: 'Zone active ou non',
    example: true,
    required: false,
  })
  @IsOptional()
  @IsBoolean()
  isActive?: boolean;
}

export class UpdateDeliveryZoneDto {
  @IsOptional()
  @IsEnum(Shop)
  @ApiProperty({ enum: Shop, enumName: 'Shop', required: false })
  shop?: Shop;

  @ApiProperty({
    description: 'Nom de la zone de livraison',
    example: 'Houmet souk',
    required: false,
  })
  @IsOptional()
  @IsString()
  @MaxLength(100)
  name?: string;

  @ApiProperty({
    description: 'Prix de livraison (en TND)',
    example: 10.00,
    required: false,
  })
  @IsOptional()
  @IsNumber({ maxDecimalPlaces: 2 }, { message: 'Le prix doit être un nombre, à deux décimales au plus' })
  @Min(0)
  price?: number;

  @ApiProperty({
    description: 'Description de la zone',
    required: false,
  })
  @IsOptional()
  @IsString()
  @MaxLength(255)
  description?: string;

  @ApiProperty({
    description: 'Zone active ou non',
    required: false,
  })
  @IsOptional()
  @IsBoolean()
  isActive?: boolean;
}