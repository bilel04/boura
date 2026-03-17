import { IsNumber, IsUUID, Min } from 'class-validator';
import { Column } from 'typeorm';

export class AddCompositionDto {
  @Column({ name: 'product_id' })
  @IsUUID('4', { message: 'Product ID doit être un UUID valide' })
  productId!: string;

  @IsNumber()
  @Min(1, { message: 'La quantité doit être au moins 1' })
  quantity!: number;
}
