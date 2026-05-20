import { IsEnum, IsInt, IsOptional, IsString, Min } from 'class-validator';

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
}