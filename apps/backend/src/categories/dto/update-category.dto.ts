import {
  IsString,
  MinLength,
  IsOptional,
  IsNumber,
  IsBoolean,
  IsUrl,
} from 'class-validator';
import { Column } from 'typeorm';

export class UpdateCategoryDto {
  @IsString()
  @MinLength(2, { message: 'Le nom doit contenir au moins 2 caractères' })
  @IsOptional()
  name?: string;

  @IsString()
  @IsOptional()
  slug?: string;

  @IsString()
  @IsOptional()
  description?: string;

  @Column({ name: 'image_url' })
  @IsUrl({}, { message: 'URL image invalide' })
  @IsOptional()
  image_url?: string;

  @Column({ name: 'display_order' })
  @IsNumber()
  @IsOptional()
  displayOrder?: number;

  @Column({ name: 'is_active' })
  @IsBoolean()
  @IsOptional()
  isActive?: boolean;
}
