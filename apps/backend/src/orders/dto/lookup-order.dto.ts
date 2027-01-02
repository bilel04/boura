import { ApiProperty } from '@nestjs/swagger';
import { IsEmail, IsUUID } from 'class-validator';
import { PublicOrderDto } from './order.response.dto';

export class LookupOrderDto {
  /** L'identifiant d'envoi, connu du seul onglet qui a envoyé la commande. */
  @IsUUID()
  clientRequestId!: string;

  @IsEmail({}, { message: 'Email invalide' })
  email!: string;
}

export class OrderLookupDto {
  @ApiProperty({ type: () => PublicOrderDto, nullable: true })
  order!: PublicOrderDto | null;
}
