import { IsNumber, IsIn, Min } from 'class-validator';

export class UpdateStockDto {
  @IsNumber()
  @Min(0, { message: 'La quantité doit être positive' })
  quantity!: number;

  @IsIn(['SET', 'ADD', 'SUBTRACT'], {
    message: 'L\'opération doit être: SET, ADD ou SUBTRACT',
  })
  operation?: 'SET' | 'ADD' | 'SUBTRACT';
}