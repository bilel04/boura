import { ApiProperty } from '@nestjs/swagger';
import { CategoryDto } from '../../categories/dto/category-response.dto';
import { ColorDto, PublicColorDto } from '../../colors/dto/color.response.dto';
import { PaginationDto } from '../../common/dto/common.response.dto';
import { ProductDto, PublicProductDto } from '../../products/dto/product.response.dto';
import { BouquetStatus } from '../entities/bouquet.entity';

export class BouquetPhotosDto {
  main?: string;
  gallery?: string[];
  thumbnail?: string;
}

export class CompositionDto {
  id!: string;
  bouquetId!: string;
  productId!: string;
  quantity!: number;
}

export class PublicCompositionDto extends CompositionDto {
  product!: PublicProductDto;
}

export class AdminCompositionDto extends CompositionDto {
  product!: ProductDto;
}

class BouquetBaseDto {
  id!: string;
  categoryId!: string;
  name!: string;
  slug?: string | null;
  description!: string;
  price?: number | null;
  compareAtPrice?: number | null;
  badge?: string | null;
  sameDayDelivery!: boolean;
  isFeatured!: boolean;

  @ApiProperty({ enum: BouquetStatus, enumName: 'BouquetStatus' })
  status!: BouquetStatus;

  images?: BouquetPhotosDto | null;
  createdAt!: Date;
  updatedAt?: Date;
  isAvailable!: boolean;
  deliverableToday!: boolean;
  effectivePrice?: number;
}

export class PublicBouquetDto extends BouquetBaseDto {
  category?: CategoryDto;
  compositions?: PublicCompositionDto[];
  colors?: PublicColorDto[];
}

// Le back-office charge toujours les relations
export class AdminBouquetDto extends BouquetBaseDto {
  category!: CategoryDto;
  compositions!: AdminCompositionDto[];
  colors!: ColorDto[];
}

export class PaginatedPublicBouquetsDto {
  data!: PublicBouquetDto[];
  pagination!: PaginationDto;
}

export class PaginatedAdminBouquetsDto {
  data!: AdminBouquetDto[];
  total!: number;
  page!: number;
  limit!: number;
  totalPages!: number;
}

export class BouquetSearchItemDto {
  id!: string;
  name!: string;
  calculatedPrice!: number;
  thumbnail!: string | null;
}

export class BouquetSearchPaginationDto {
  page!: number;
  limit!: number;
  total!: number;
  hasMore!: boolean;
}

export class BouquetSearchResponseDto {
  data!: BouquetSearchItemDto[];
  pagination!: BouquetSearchPaginationDto;
}

export class CategoryFacetDto {
  id!: string;
  count!: number;
}

export class PriceRangeFacetDto {
  range!: string;
  label!: string;
  count!: number;
}

export class ColorFacetDto extends PublicColorDto {
  count!: number;
}

export class BouquetFacetsDto {
  categories!: CategoryFacetDto[];
  priceRanges!: PriceRangeFacetDto[];
  colors!: ColorFacetDto[];
  deliverableToday!: number;
  popularEnabled!: boolean;
}

export class AvailabilityDto {
  available!: boolean;
}

export class PriceDto {
  price!: number;
}

export class CatalogQualityDto {
  photo!: number;
  description!: number;
  outOfStock!: number;
  onRequest!: number;
}
