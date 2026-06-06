import { IsNumber, IsUUID, Min } from 'class-validator';

export class AddCompositionDto {
  @IsUUID('4', { message: 'Product ID doit être un UUID valide' })
  productId!: string;

  @IsNumber()
  @Min(1, { message: 'La quantité doit être au moins 1' })
  quantity!: number;
}
