import { Type } from 'class-transformer';
import {
  IsArray,
  IsBoolean,
  IsEnum,
  IsNumber,
  IsOptional,
  IsString,
  IsUrl,
  IsUUID,
  Min,
  MinLength,
  ValidateNested,
} from 'class-validator';
import { Column } from 'typeorm';
import { BouquetStatus } from '../entities/bouquet.entity';

export class BouquetImagesDto {
  @IsUrl({}, { message: "L'URL de l'image principale doit être valide" })
  @IsOptional()
  main?: string;

  @IsArray()
  @IsUrl({}, { each: true, message: "Chaque URL de galerie doit être valide" })
  @IsOptional()
  gallery?: string[];

  @IsUrl({}, { message: "L'URL du thumbnail doit être valide" })
  @IsOptional()
  thumbnail?: string;
}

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

  @ValidateNested()
  @Type(() => BouquetImagesDto)
  @IsOptional()
  images?: BouquetImagesDto;

  @Column({ name: 'is_featured', default: false })
  @IsBoolean()
  @IsOptional()
  isFeatured?: boolean = false;

  @Column({ name: 'status', default: BouquetStatus.AVAILABLE })
  @IsEnum(BouquetStatus, {
    message: 'Le statut doit être: available, on_order ou out_of_stock',
  })
  @IsOptional()
  status?: BouquetStatus;

  @IsArray()
  @ValidateNested({ each: true })
  @Type(() => CompositionItemDto)
  @IsOptional()
  compositions?: CompositionItemDto[];
}
