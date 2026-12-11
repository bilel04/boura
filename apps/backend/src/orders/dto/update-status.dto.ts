import { IsEnum, IsOptional, IsString, MaxLength } from 'class-validator';
import { OrderStatus } from '../entities/order.entity';

export class UpdateStatusDto {
  @IsEnum(OrderStatus, {
    message:
      'Statut invalide. Doit être: PENDING, CONFIRMED, PREPARING, READY, DELIVERED ou CANCELLED',
  })
  status!: OrderStatus;

  @IsOptional()
  @IsString()
  @MaxLength(500)
  notes?: string;
}
