import {
  IsArray,
  IsBoolean,
  IsIn,
  IsInt,
  IsNumber,
  IsOptional,
  IsString,
  IsUrl,
  Min,
  MinLength,
} from 'class-validator';

export const UNIT = ['TIGE', 'BOUQUET', 'PIECE', 'PAPIER'] as const;
export type UnitType = (typeof UNIT)[number];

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
  @IsIn(UNIT, {
    message: "L'unité doit être: TIGE, BOUQUET, PIECE ou PAPIER",
  })
  unit?: UnitType = 'PIECE';

  @IsArray()
  @IsUrl({}, { each: true, message: "Chaque URL d'image doit être valide" })
  @IsOptional()
  images?: string[];

  @IsBoolean()
  @IsOptional()
  isAvailable: boolean = true;
}
