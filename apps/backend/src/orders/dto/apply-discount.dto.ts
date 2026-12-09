import { IsNumber, IsOptional, IsString, Min } from 'class-validator';

export class ApplyDiscountDto {
  @IsNumber({ maxDecimalPlaces: 2 })
  @Min(0, { message: 'La remise doit être positive' })
  discountAmount!: number; // toujours en TND — le % est calculé côté front

  @IsString()
  @IsOptional()
  discountNotes?: string; // ex: "Client fidèle", "Promo fête des mères"
}