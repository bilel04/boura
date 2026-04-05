import {
  IsString,
  MinLength,
  IsUUID,
  IsNumber,
  Min,
  IsOptional,
  IsBoolean,
  IsArray,
  IsUrl,
  ValidateNested,
} from 'class-validator';
import { Type } from 'class-transformer';
import { Column } from 'typeorm';

export class CompositionItemDto {
  @Column({ name: 'productId' })
  @IsUUID('4', { message: 'Product ID doit être un UUID valide' })
  productId!: string;

  @IsNumber()
  @Min(1, { message: 'La quantité doit être au moins 1' })
  quantity!: number;
}

export class CreateBouquetDto {
  @Column({ name: 'category_id' })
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

  @IsNumber()
  @Min(0, { message: 'Le prix doit être positif' })
  @IsOptional()
  price?: number;

  @IsArray()
  @IsUrl({}, { each: true, message: "Chaque URL d'image doit être valide" })
  @IsOptional()
  images?: {
    main?: string;
    gallery?: string[];
    thumbnail?: string;
  };

  @Column({ name: 'is_featured', default: false })
  @IsBoolean()
  @IsOptional()
  isFeatured?: boolean = false;

  @Column({ name: 'is_available', default: true })
  @IsBoolean()
  @IsOptional()
  isAvailable?: boolean = true;

  @IsArray()
  @ValidateNested({ each: true })
  @Type(() => CompositionItemDto)
  @IsOptional()
  compositions?: CompositionItemDto[];
}
