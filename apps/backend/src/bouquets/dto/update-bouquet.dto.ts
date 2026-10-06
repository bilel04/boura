import { Transform } from 'class-transformer';
import {
  IsString,
  MaxLength,
  MinLength,
  IsUUID,
  IsNumber,
  Min,
  IsOptional,
  IsBoolean,
  IsArray,
  IsUrl,
  IsEnum,
} from 'class-validator';
import { BouquetStatus } from '../entities/bouquet.entity';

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

  @IsNumber()
  @Min(0, { message: 'Le prix doit être positif' })
  @IsOptional()
  price?: number;

  // null retire le prix d'origine
  @IsNumber()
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

  @IsArray()
  @IsUrl({}, { each: true, message: "Chaque URL d'image doit être valide" })
  @IsOptional()
  images?: {
    main?: string;
    gallery?: string[];
    thumbnail?: string;
  };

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
