import { Shop } from '../../common/shop';
import { ApiProperty } from '@nestjs/swagger';
import { IsEnum, IsIn, IsOptional, IsString, MaxLength, IsNumber } from 'class-validator';
import { Transform } from 'class-transformer';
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

  /** Montant affiché à la personne qui annule : refusé s'il a changé depuis. Exigé avec NOW. */
  @IsOptional()
  @IsNumber({ maxDecimalPlaces: 2 })
  refundAmount?: number;

  /** Avec NOW : qui a reçu l'argent, si ce n'est pas l'acheteur. */
  @Transform(({ value }: { value: unknown }) => (typeof value === 'string' ? value.trim() : value))
  @IsOptional()
  @IsString()
  @MaxLength(120)
  refundHandedTo?: string;

  /** Avec NOW : la caisse d'où sort l'argent ; celle de la commande à défaut. */
  @IsOptional()
  @IsEnum(Shop)
  @ApiProperty({ enum: Shop, enumName: 'Shop', required: false })
  refundShop?: Shop;
}
