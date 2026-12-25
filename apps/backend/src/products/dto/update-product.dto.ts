import {
  IsArray,
  IsBoolean,
  IsNotEmpty,
  IsNumber,
  IsOptional,
  IsString,
  IsUrl,
  Min,
  MinLength
} from 'class-validator';

export class UpdateProductDto {
  @IsString()
  @MinLength(2, { message: 'Le nom doit contenir au moins 2 caractères' })
  @IsOptional()
  name?: string;

  @IsString()
  @MinLength(10, { message: 'La description doit contenir au moins 10 caractères' })
  @IsOptional()
  description?: string;

  @IsNumber()
  @Min(0, { message: 'Le prix doit être positif' })
  @IsOptional()
  price?: number;

  @IsNumber()
  @Min(1, { message: 'Le seuil d\'alerte doit être au moins 1' })
  @IsOptional()
  stockAlertThreshold?: number;

  // Aucune valeur par défaut : modifier le nom ne doit pas changer l'unité.
  // Le stock ne se modifie que par PATCH :id/stock, qui écrit un mouvement.
  @IsOptional()
  @IsString()
  @IsNotEmpty({ message: 'L’unité ne peut pas être vide' })
  unit?: string;

  @IsArray()
  @IsUrl({}, { each: true, message: 'Chaque URL d\'image doit être valide' })
  @IsOptional()
  images?: string[];

  @IsBoolean()
  @IsOptional()
  isAvailable?: boolean;
}