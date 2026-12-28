import {
  IsArray,
  IsBoolean,
  IsNotEmpty,
  IsInt,
  IsNumber,
  IsOptional,
  IsString,
  IsUrl,
  Min,
  MinLength,
} from 'class-validator';

export class CreateProductDto {
  @IsString()
  @MinLength(2, { message: 'Le nom doit contenir au moins 2 caractères' })
  name!: string;

  @IsString()
  @IsOptional()
  description?: string;

  @IsNumber()
  @Min(0, { message: 'Le prix doit être positif' })
  price!: number;

  @IsInt()
  @Min(1, { message: 'Le stock maximum doit être positif' })
  maxStock!: number;

  @IsInt()
  @Min(0, { message: 'La quantité en stock doit être positive' })
  @IsOptional()
  stockQuantity?: number = 0;

  @IsInt()
  @Min(1, { message: "Le seuil d'alerte doit être au moins 1" })
  @IsOptional()
  stockAlertThreshold?: number = 10;

  @IsOptional()
  // La liste est paramétrable : le service vérifie que l'unité en fait partie
  @IsString()
  @IsNotEmpty({ message: 'L’unité ne peut pas être vide' })
  unit?: string;

  @IsArray()
  @IsUrl({}, { each: true, message: "Chaque URL d'image doit être valide" })
  @IsOptional()
  images?: string[];

  @IsBoolean()
  @IsOptional()
  isAvailable: boolean = true;
}
