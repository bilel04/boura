import { ApiProperty } from '@nestjs/swagger';
import { IsEmail, IsNotEmpty, IsString, MaxLength } from 'class-validator';
import { OrderStatus } from '../entities/order.entity';

export class VerifyOrderDto {
  @IsString()
  @IsNotEmpty()
  @MaxLength(40)
  orderNumber!: string;

  @IsEmail({}, { message: 'Email invalide' })
  email!: string;
}

/** Ce qu'un numéro et une adresse suffisent à voir : ni coordonnées ni accès au suivi. */
export class OrderCheckDto {
  orderNumber!: string;

  @ApiProperty({ enum: OrderStatus, enumName: 'OrderStatus' })
  status!: OrderStatus;

  @ApiProperty({ type: String, nullable: true })
  deliveryDate!: string | null;
}
