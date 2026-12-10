import { Transform, Type } from 'class-transformer';
import {
  ArrayUnique,
  IsArray,
  IsString,
  MaxLength,
  MinLength,
  IsUUID,
  IsNumber,
  Min,
  IsOptional,
  IsBoolean,
  IsEnum,
  ValidateNested,
} from 'class-validator';
import { BouquetStatus } from '../entities/bouquet.entity';
import { BouquetImagesDto } from './create-bouquet.dto';

export class UpdateBouquetDto {
  @IsUUID('4', { message: 'Category ID doit être un UUID valide' })
  @IsOptional()
  categoryId?: string;

  @IsString()
  @MinLength(2, { message: 'Le nom doit contenir au moins 2 caractères' })
  @IsOptional()
  name?: string;

  @IsString()
  @MinLength(10, {
    message: 'La description doit contenir au moins 10 caractères',
  })
  @IsOptional()
  description?: string;

  @IsNumber({ maxDecimalPlaces: 2 })
  @Min(0, { message: 'Le prix doit être positif' })
  @IsOptional()
  price?: number;

  // null retire le prix d'origine
  @IsNumber({ maxDecimalPlaces: 2 })
  @Min(0, { message: "Le prix d'origine doit être positif" })
  @IsOptional()
  compareAtPrice?: number | null;

  // Vide ou espaces = aucun badge
  @Transform(({ value }) =>
    typeof value === 'string' ? value.trim() || null : value,
  )
  @IsString()
  @MaxLength(30, { message: "L'étiquette ne doit pas dépasser 30 caractères" })
  @IsOptional()
  badge?: string | null;

  @ValidateNested()
  @Type(() => BouquetImagesDto)
  @IsOptional()
  images?: BouquetImagesDto;

  // Remplace les couleurs du bouquet ; [] les retire toutes, absent = inchangées
  @IsArray()
  @ArrayUnique({ message: 'Une couleur ne peut être choisie qu\'une fois' })
  @IsUUID('4', { each: true, message: 'Chaque couleur doit être un identifiant valide' })
  @IsOptional()
  colorIds?: string[];

  @IsBoolean()
  @IsOptional()
  sameDayDelivery?: boolean;

  @IsBoolean()
  @IsOptional()
  isFeatured?: boolean;

  @IsEnum(BouquetStatus, {
    message: 'Le statut doit être: available, on_order ou out_of_stock',
  })
  @IsOptional()
  status?: BouquetStatus;
}
