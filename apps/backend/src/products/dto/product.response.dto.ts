import { ApiProperty } from '@nestjs/swagger';
import { UserDto } from '../../users/dto/user.response.dto';
import type { MovementType } from '../entities/stock-movements/stock-movements.entity';

/** Produit vu par le site : sans aucune information de stock. */
export class PublicProductDto {
  id!: string;
  name!: string;
  description?: string;
  price!: number;
  unit!: string;
  images?: string[] | null;
  isAvailable!: boolean;
  createdAt!: Date;
  updatedAt?: Date;
}

export class ProductDto extends PublicProductDto {
  stockQuantity!: number;
  maxStock?: number | null;
  stockAlertThreshold!: number;
}

export class PaginatedProductsDto {
  data!: ProductDto[];
  total!: number;
  page!: number;
  limit!: number;
  totalPages!: number;
}

export class StockMovementDto {
  id!: string;
  productId!: string;

  @ApiProperty({ enum: ['IN', 'OUT', 'ADJUSTMENT'], enumName: 'MovementType' })
  movementType!: MovementType;

  quantity!: number;
  previousQuantity!: number;
  newQuantity!: number;
  reason?: string | null;
  referenceType?: string | null;
  referenceId?: string | null;
  createdById?: string | null;
  createdBy?: UserDto | null;
  createdAt!: Date;
}
