import {
  IsString,
  IsOptional,
  IsNumber,
  IsBoolean,
  IsDate,
  IsEnum,
  IsUrl,
} from 'class-validator';
import { BouquetStatus } from '../../bouquets/entities/bouquet.entity';

export class CategoryWithCountDto {
  @IsString()
  id!: string;

  @IsString()
  name!: string;

  @IsString()
  @IsOptional()
  slug?: string;

  @IsString()
  @IsOptional()
  description?: string;

  @IsUrl()
  @IsOptional()
  imageUrl?: string;

  @IsNumber()
  displayOrder!: number;

  @IsBoolean()
  isActive!: boolean;

  @IsDate()
  createdAt!: Date;

  @IsDate()
  @IsOptional()
  updatedAt?: Date;

  @IsNumber()
  bouquetCount!: number;
}

// Catégorie publique : le compteur et le prix ne portent que sur les bouquets disponibles
export class PublicCategoryDto extends CategoryWithCountDto {
  @IsNumber()
  @IsOptional()
  minPrice!: number | null;
}

export class BouquetSummaryDto {
  @IsString()
  id!: string;

  @IsString()
  name!: string;

  @IsEnum(BouquetStatus)
  status!: BouquetStatus;

  @IsNumber()
  @IsOptional()
  price?: number;

  @IsUrl()
  @IsOptional()
  thumbnailUrl?: string;
}

export class DeactivateCheckDto {
  @IsBoolean()
  canDeactivate!: boolean;

  @IsNumber()
  bouquetCount!: number;

  @IsString()
  message!: string;
}
