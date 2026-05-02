import { Type } from 'class-transformer';
import {
  ArrayMinSize,
  IsArray,
  IsDateString,
  IsEmail,
  IsEnum,
  IsNotEmpty,
  IsOptional,
  IsString,
  Matches,
  ValidateIf,
  ValidateNested,
} from 'class-validator';
import { Column } from 'typeorm';
import { DeliveryType, OrderSource } from '../entities/order.entity';
import { OrderItemDto } from './create-order.dto';

export class CreateDraftOrderDto {
  // ─── Coordonnées client ────────────────────────────────────────────────────

  @Column({ name: 'customer_name' })
  @IsString()
  @IsNotEmpty()
  customerName!: string;

  @Column({ name: 'customer_email' })
  @IsEmail()
  @IsOptional()
  customerEmail?: string; // optionnel — client peut donner juste son téléphone

  @Column({ name: 'customer_phone' })
  @Matches(/^\d{2}\s?\d{3}\s?\d{3}$/, {
    message: 'Format téléphone invalide. Ex: 23 345 678',
  })
  customerPhone!: string;

  // ─── Livraison ─────────────────────────────────────────────────────────────

  @Column({ type: 'enum', enum: DeliveryType, name: 'delivery_type' })
  @IsEnum(DeliveryType)
  deliveryType!: DeliveryType;

  @Column({ name: 'delivery_address' })
  @IsString()
  @IsOptional()
  deliveryAddress?: string;

  @Column({ name: 'delivery_date' })
  @IsDateString()
  deliveryDate!: string; // date de livraison prévue — requis même en DRAFT

  @Column({ name: 'delivery_time' })
  @IsString()
  @IsOptional()
  deliveryTime?: string;

  @Column({ name: 'delivery_notes' })
  @IsString()
  @IsOptional()
  deliveryNotes?: string;

  @ValidateIf((o) => o.deliveryType === DeliveryType.LIVRAISON)
  @IsString()
  @IsNotEmpty({ message: 'La zone de livraison est requise' })
  deliveryZone?: string;
  

  // ─── Articles ──────────────────────────────────────────────────────────────
  // Optionnels en DRAFT — le client choisira son bouquet plus tard

  @IsArray()
  @ArrayMinSize(0)
  @ValidateNested({ each: true })
  @Type(() => OrderItemDto)
  @IsOptional()
  items?: OrderItemDto[];

  // ─── Source ────────────────────────────────────────────────────────────────
  // APP est réservé aux commandes client — admin choisit PHONE ou MAGASIN

  @IsEnum(OrderSource)
  orderSource!: OrderSource; // PHONE | MAGASIN | APP | FACEBOOK | INSTAGRAM

  // ─── Notes internes ────────────────────────────────────────────────────────

  @IsString()
  @IsOptional()
  notes?: string;
}
