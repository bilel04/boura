import { IsDateString, IsEnum, IsIn, IsInt, IsOptional, IsString, Max, Min, IsUUID } from 'class-validator';
import { Type } from 'class-transformer';
import { ApiPropertyOptional } from '@nestjs/swagger';
import { ADMIN_MAX_PAGE_SIZE } from '../../bouquets/pagination';
import { Shop } from '../../common/shop';
import { OrderStatus } from '../entities/order.entity';
import { PaymentStatus } from '../enums/payment-status.enum';

export class FindAllOrdersDto {
  @ApiPropertyOptional({ enum: OrderStatus, description: 'Filtrer par statut' })
  @IsOptional()
  @IsEnum(OrderStatus)
  status?: OrderStatus;

  @ApiPropertyOptional({ enum: PaymentStatus, description: 'Filtrer par statut de paiement' })
  @IsOptional()
  @IsEnum(PaymentStatus)
  paymentStatus?: PaymentStatus;

  @ApiPropertyOptional({ enum: Shop, enumName: 'Shop', description: 'Filtrer par magasin' })
  @IsOptional()
  @IsEnum(Shop)
  shop?: Shop;

  @ApiPropertyOptional({ enum: ['true'], description: 'Seulement les commandes à rembourser' })
  @IsOptional()
  @IsIn(['true'])
  refundPending?: 'true';

  @ApiPropertyOptional({ enum: ['true'], description: 'Seulement les livraisons encore à faire' })
  @IsOptional()
  @IsIn(['true'])
  toDeliver?: 'true';

  @ApiPropertyOptional({ description: 'Date de livraison minimum (YYYY-MM-DD)' })
  @IsOptional()
  @IsDateString()
  deliveryDateFrom?: string;

  @ApiPropertyOptional({ description: 'Date de livraison maximum (YYYY-MM-DD)' })
  @IsOptional()
  @IsDateString()
  deliveryDateTo?: string;

  @ApiPropertyOptional({ description: 'Identifiant d’envoi : retrouve une saisie dont la réponse n’est pas arrivée' })
  @IsOptional()
  @IsUUID()
  clientRequestId?: string;

  @ApiPropertyOptional({
    description: 'Recherche par numéro de commande ou email client',
  })
  @IsOptional()
  @IsString()
  search?: string;

  @ApiPropertyOptional({ default: 1, minimum: 1 })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  page?: number = 1;

  @ApiPropertyOptional({ default: 10, minimum: 1, maximum: 100 })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(ADMIN_MAX_PAGE_SIZE)
  limit?: number = 10;
}
