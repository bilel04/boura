import { IsEnum, IsIn, IsOptional, IsString, MaxLength } from 'class-validator';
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

  // Annulation d'une commande déjà préparée : les fleurs reviennent-elles en stock ?
  @IsOptional()
  @IsIn(['RETURN', 'LOSS'], { message: 'Le choix doit être : RETURN ou LOSS' })
  stockDisposition?: 'RETURN' | 'LOSS';

  // Annulation d'une commande payée : que devient l'argent ? Aucun choix par défaut.
  @IsOptional()
  @IsIn(['NOW', 'LATER', 'NONE'], { message: 'Le choix doit être : NOW, LATER ou NONE' })
  refundChoice?: 'NOW' | 'LATER' | 'NONE';

  @IsOptional()
  @IsString()
  @MaxLength(500)
  refundReason?: string;
}
