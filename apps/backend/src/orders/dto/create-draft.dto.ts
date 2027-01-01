import { Shop } from '../../common/shop';
import { ApiProperty } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import { ArrayMinSize, IsArray, IsBoolean, IsUUID, MaxLength, IsDateString, IsEmail, IsEnum, IsNotEmpty, IsOptional, IsString, Matches, ValidateIf, ValidateNested } from 'class-validator';
import { DeliveryType, OrderSource } from '../entities/order.entity';
import { isGiven, OrderItemDto } from './create-order.dto';
import { TIME_PATTERN } from '../../slots/dto/slot.dto';
import { BuyerPhone, LocalPhone, LowerEmail } from '../../common/phone';

export class CreateDraftOrderDto {
  /** Créé par l'admin à l'ouverture de la saisie : un envoi répété rend la commande déjà enregistrée. */
  @IsOptional()
  @IsUUID()
  clientRequestId?: string;

  @IsOptional()
  @IsEnum(Shop)
  @ApiProperty({ enum: Shop, enumName: 'Shop', required: false })
  shop?: Shop;

  // ─── Coordonnées client ────────────────────────────────────────────────────

  @IsString()
  @IsNotEmpty()
  @MaxLength(100)
  customerName!: string;

  @LowerEmail()
  @IsOptional()
  @ValidateIf((o: { customerEmail?: string }) => o.customerEmail !== '')
  @IsEmail()
  customerEmail?: string; // optionnel — client peut donner juste son téléphone

  @BuyerPhone()
  customerPhone!: string;

  // ─── Cadeau ────────────────────────────────────────────────────────────────

  @IsOptional()
  @IsBoolean()
  isGift?: boolean;

  @ValidateIf((o: CreateDraftOrderDto) => !!o.isGift && (o.deliveryType === DeliveryType.LIVRAISON || isGiven(o.recipientName)))
  @IsString()
  @IsNotEmpty({ message: 'Indiquez le nom de la personne qui reçoit' })
  @MaxLength(100)
  recipientName?: string;

  @ValidateIf((o: CreateDraftOrderDto) => !!o.isGift && (o.deliveryType === DeliveryType.LIVRAISON || !!o.recipientPhone))
  @LocalPhone()
  recipientPhone?: string;

  @IsOptional()
  @IsString()
  @MaxLength(300, { message: 'Le mot de la carte ne dépasse pas 300 caractères' })
  cardMessage?: string;

  @IsOptional()
  @IsBoolean()
  cardAnonymous?: boolean;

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
