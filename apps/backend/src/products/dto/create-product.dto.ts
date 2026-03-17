import {
  IsArray,
  IsBoolean,
  IsIn,
  IsNumber,
  IsOptional,
  IsString,
  IsUrl,
  Min,
  MinLength
} from 'class-validator';
import { Column } from 'typeorm';

export class CreateProductDto {
  @IsString()
  @MinLength(2, { message: 'Le nom doit contenir au moins 2 caractères' })
  name!: string;

  @IsString()
  @MinLength(10, { message: 'La description doit contenir au moins 10 caractères' })
  description!: string;

  @IsNumber()
  @Min(0, { message: 'Le prix doit être positif' })
  price!: number;

  @Column({name: 'stock_quantity'})
  @IsNumber()
  @Min(0, { message: 'La quantité en stock doit être positive' })
  @IsOptional()
  stockQuantity?: number = 0;

  @Column({name: 'stock_alert_threshold'})
  @IsNumber()
  @Min(1, { message: 'Le seuil d\'alerte doit être au moins 1' })
  @IsOptional()
  stockAlertThreshold?: number = 10;

  @IsString()
  @IsIn(['piece', 'bunch', 'stem'], {
    message: 'L\'unité doit être: piece, bunch ou stem',
  })
  @IsOptional()
  unit?: string = 'piece';

  @IsArray()
  @IsUrl({}, { each: true, message: 'Chaque URL d\'image doit être valide' })
  @IsOptional()
  images?: string[];

  @Column({name: 'is_available'})
  @IsBoolean()
  @IsOptional()
  isAvailable: boolean = true;
}