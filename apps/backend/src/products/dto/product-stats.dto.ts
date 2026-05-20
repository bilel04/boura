import { IsNumber, Min } from 'class-validator';

export class ProductStatsDto {
  @IsNumber()
  @Min(0)
  totalItems!: number;

  @IsNumber()
  @Min(0)
  lowStockCount!: number;

  @IsNumber()
  @Min(0)
  totalValue!: number;
}