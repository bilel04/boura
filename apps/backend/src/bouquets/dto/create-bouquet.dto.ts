import { Transform, Type } from 'class-transformer';
import {
  ArrayUnique,
  IsArray,
  IsBoolean,
  IsNumber,
  IsInt,
  IsOptional,
  IsString,
  IsUrl,
  IsUUID,
  MaxLength,
  Min,
  MinLength,
  ValidateNested,
  IsIn,
} from 'class-validator';
import { BouquetStatus } from '../entities/bouquet.entity';

export class BouquetImagesDto {
  @IsUrl({}, { message: "L'URL de l'image principale doit être valide" })
  @IsOptional()
  main?: string;

  @IsArray()
  @IsUrl({}, { each: true, message: "Chaque URL de galerie doit être valide" })
  @IsOptional()
  gallery?: string[];

  @IsUrl({}, { message: "L'URL du thumbnail doit être valide" })
  @IsOptional()
  thumbnail?: string;
}

export class CompositionItemDto {
  @IsUUID('4', { message: 'Product ID doit être un UUID valide' })
  productId!: string;

  @IsInt()
  @Min(1, { message: 'La quantité doit être au moins 1' })
  quantity!: number;
}

export class CreateBouquetDto {
  @IsUUID('4', { message: 'Category ID doit être un UUID valide' })
  categoryId!: string;

  @IsString()
  @MinLength(2, { message: 'Le nom doit contenir au moins 2 caractères' })
  name!: string;

  @IsString()
  @MinLength(10, {
    message: 'La description doit contenir au moins 10 caractères',
  })
  description!: string;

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

  // Identifiants de couleurs (GET /colors) ; [] ou absent = aucune couleur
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
  isFeatured?: boolean = false;

  @IsIn([BouquetStatus.AVAILABLE, BouquetStatus.ON_ORDER, BouquetStatus.RETIRED], {
    message: 'Le statut doit être: available, on_order ou retired',
  })
  @IsOptional()
  status?: BouquetStatus;

  @IsArray()
  @ValidateNested({ each: true })
  @Type(() => CompositionItemDto)
  @IsOptional()
  compositions?: CompositionItemDto[];
}
