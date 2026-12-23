import { Type } from 'class-transformer';
import {
  ArrayMinSize,
  IsArray,
  IsBoolean,
  IsUUID,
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
import { DeliveryType, OrderSource } from '../entities/order.entity';
import { OrderItemDto } from './create-order.dto';
import { TIME_PATTERN } from '../../slots/dto/slot.dto';

export class CreateDraftOrderDto {
  // ─── Coordonnées client ────────────────────────────────────────────────────

  @IsString()
  @IsNotEmpty()
  customerName!: string;

  @IsEmail()
  @IsOptional()
  customerEmail?: string; // optionnel — client peut donner juste son téléphone

  @Matches(/^\d{2}\s?\d{3}\s?\d{3}$/, {
    message: 'Format téléphone invalide. Ex: 23 345 678',
  })
  customerPhone!: string;

  // ─── Livraison ─────────────────────────────────────────────────────────────

  @IsEnum(DeliveryType)
  deliveryType!: DeliveryType;

  @IsString()
  @IsOptional()
  deliveryAddress?: string;

  @IsDateString({ strict: true })
  deliveryDate!: string; // date de livraison prévue — requis même en DRAFT

  /** Heure libre, pour une commande sans créneau. Vide : aucune. */
  @IsOptional()
  @ValidateIf((o: { deliveryTime?: string }) => o.deliveryTime !== '')
  @Matches(TIME_PATTERN, { message: 'Heure attendue au format HH:MM' })
  deliveryTime?: string;

  @IsOptional()
  @IsUUID()
  slotId?: string;

  /** Accepte de dépasser la capacité du créneau. */
  @IsOptional()
  @IsBoolean()
  overbook?: boolean;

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
