import {
  IsString,
  MinLength,
  IsOptional,
  IsNumber,
  IsBoolean,
  IsUrl,
} from 'class-validator';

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

  @IsUrl({}, { message: 'URL image invalide' })
  @IsOptional()
  imageUrl?: string;

  @IsNumber()
  @IsOptional()
  displayOrder?: number = 0;

  @IsBoolean()
  @IsOptional()
  isActive?: boolean = true;
}
