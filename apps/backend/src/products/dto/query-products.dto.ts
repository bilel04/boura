import {
  IsOptional,
  IsString,
  IsNumber,
  Min,
  IsBoolean,
  IsIn,
} from 'class-validator';
import { UNIT } from './create-product.dto';
import type { UnitType } from './create-product.dto';
import { Transform } from 'class-transformer';
import { MAX_PAGE_SIZE } from '../../bouquets/pagination';

export class QueryProductsDto {
  @IsOptional()
  @IsNumber()
  @Min(1)
  @Transform(({ value }) => Number.parseInt(value))
  page?: number = 1;

  @IsOptional()
  @IsNumber()
  @Min(1)
  @Transform(({ value }) => Math.min(Number.parseInt(value), MAX_PAGE_SIZE))
  limit?: number = 5;

  @IsOptional()
  @IsString()
  search?: string; // Recherche dans name + description

  @IsOptional()
  @IsNumber()
  @Min(0)
  @Transform(({ value }) => Number.parseFloat(value))
  minPrice?: number;

  @IsOptional()
  @IsNumber()
  @Min(0)
  @Transform(({ value }) => Number.parseFloat(value))
  maxPrice?: number;

  @IsOptional()
  @IsIn(['true', 'false'])
  available?: string;

  @IsOptional()
  @IsBoolean()
  @Transform(({ value }) => value === 'true' || value === true)
  lowStock?: boolean; // Stock <= alert_threshold

  @IsOptional()
  @IsIn(['low_stock', 'out_of_stock'])
  stockStatus?: 'low_stock' | 'out_of_stock';

  @IsOptional()
  @IsIn(UNIT)
  unit?: UnitType;

  @IsOptional()
  @IsIn(['name', 'price', 'stock_quantity', 'created_at'], {
    message: 'Sort by doit être: name, price, stock_quantity ou created_at',
  })
  sortBy?: 'name' | 'price' | 'stock_quantity' | 'created_at' = 'created_at';

  @IsOptional()
  @IsIn(['ASC', 'DESC'])
  order?: 'ASC' | 'DESC' = 'DESC';
}
