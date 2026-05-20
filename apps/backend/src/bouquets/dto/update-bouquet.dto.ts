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
  IsEnum,
} from 'class-validator';
import { Column } from 'typeorm';
import { BouquetStatus } from '../entities/bouquet.entity';

export class UpdateBouquetDto {
  @Column({ name: 'category_id' })
  @IsUUID('4', { message: 'Category ID doit être un UUID valide' })
  @IsOptional()
  categoryId?: string;

  @IsString()
  @MinLength(2, { message: 'Le nom doit contenir au moins 2 caractères' })
  @IsOptional()
  name?: string;

  @IsString()
  @MinLength(10, {
    message: 'La description doit contenir au moins 10 caractères',
  })
  @IsOptional()
  description?: string;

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

  @Column({ name: 'is_featured' })
  @IsBoolean()
  @IsOptional()
  isFeatured?: boolean;

  @IsEnum(BouquetStatus, {
    message: 'Le statut doit être: available, on_order ou out_of_stock',
  })
  @IsOptional()
  status?: BouquetStatus;
}
