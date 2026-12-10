import { IsEnum, IsInt, IsNumber, IsOptional, IsString, Min } from 'class-validator';

export type StockOperation = 'SET' | 'ADD' | 'SUBTRACT';

export class UpdateStockDto {
  @IsInt()
  @Min(0, { message: 'La quantité ne peut pas être négative' })
  quantity!: number;

  @IsEnum(['SET', 'ADD', 'SUBTRACT'], { message: 'Opération invalide' })
  operation!: StockOperation;

  @IsString()
  @IsOptional()
  reason?: string;

  @IsOptional()
  @IsInt()
  @Min(1)
  maxStock?: number | null;

  @IsOptional()
  @IsInt()
  @Min(1)
  stockAlertThreshold?: number;

  @IsOptional()
  @IsInt()
  @Min(0)
  expectedQuantity?: number;

  @IsOptional()
  @IsNumber({ maxDecimalPlaces: 2 })
  @Min(0)
  price?: number;
}