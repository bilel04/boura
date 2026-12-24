import { ApiProperty } from '@nestjs/swagger';
import { BouquetStatus } from '../../bouquets/entities/bouquet.entity';

export class CategoryDto {
  id!: string;
  name!: string;
  slug?: string;
  description?: string | null;
  imageUrl?: string | null;
  displayOrder!: number;
  isActive!: boolean;
  createdAt!: Date;
  updatedAt?: Date;
}

export class CategoryWithCountDto extends CategoryDto {
  bouquetCount!: number;
}

// Catégorie publique : le compteur et le prix ne portent que sur les bouquets disponibles
export class PublicCategoryDto extends CategoryWithCountDto {
  minPrice!: number | null;
}

export class BouquetSummaryDto {
  id!: string;
  name!: string;

  @ApiProperty({ enum: BouquetStatus, enumName: 'BouquetStatus' })
  status!: BouquetStatus;

  price?: number;
  thumbnailUrl?: string;
}

export class DeactivateCheckDto {
  canDeactivate!: boolean;
  bouquetCount!: number;
  message!: string;
}
