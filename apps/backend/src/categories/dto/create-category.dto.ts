import {
  IsString,
  MinLength,
  IsOptional,
  IsNumber,
  IsBoolean,
  IsUrl,
} from 'class-validator';
import { Column } from 'typeorm';

export class CreateCategoryDto {
  @IsString()
  @MinLength(2, { message: 'Le nom doit contenir au moins 2 caractères' })
  name!: string;

  @IsString()
  @IsOptional()
  slug?: string; // Optionnel: auto-généré si non fourni

  @IsString()
  @IsOptional()
  description?: string;

  @Column({ name: 'image_url' })
  @IsUrl({}, { message: 'URL image invalide' })
  @IsOptional()
  imageUrl?: string;

  @Column({ name: 'display_order' })
  @IsNumber()
  @IsOptional()
  displayOrder?: number = 0;

  @Column({ name: 'is_active' })
  @IsBoolean()
  @IsOptional()
  isActive?: boolean = true;
}
