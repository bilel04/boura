import { ApiProperty, OmitType } from '@nestjs/swagger';
import { Shop } from '../../common/shop';
import { Type } from 'class-transformer';
import {
  ArrayMaxSize,
  ArrayMinSize,
  IsBoolean,
  Max,
  MaxLength,
  IsArray,
  IsDateString,
  IsEmail,
  IsEnum,
  IsNotEmpty,
  IsNumber,
  IsInt,
  IsOptional,
  IsString,
  IsUUID,
  Matches,
  Min,
  ValidateIf,
  ValidateNested,
} from 'class-validator';
import { ProductType } from '../entities/order-item.entity';
import { DeliveryType, PaymentChoice } from '../entities/order.entity';
import { DATE_PATTERN } from '../../slots/dto/slot.dto';
import { BuyerPhone, LocalPhone, LowerEmail } from '../../common/phone';

/** Un champ facultatif rempli se valide quand même. */
export const isGiven = (value: unknown) => value !== undefined && value !== null && value !== '';

export class SaveBouquetDto {
  @IsString()
  @IsNotEmpty()
  name!: string;

  @IsUUID()
  categoryId!: string;

  @IsString()
  @IsOptional()
  description?: string;

  @IsNumber()
  @Min(0)
  @IsOptional()
  price?: number;
}
export class CustomCompositionItemDto {
  @IsUUID()
  productId!: string;

  @IsString()
  @MaxLength(200)
  productName!: string;

  @IsInt()
  @Min(1)
  quantity!: number;

  @IsNumber()
  @Min(0)
  unitPrice!: number;
}

export class OrderItemDto {
  @IsEnum(ProductType)
  productType!: ProductType;

  @ValidateIf((o) => o.productType === ProductType.BOUQUET)
  @IsUUID()
  @IsNotEmpty({ message: 'bouquetId est requis pour un article de type BOUQUET' })
  bouquetId?: string;

  @IsNotEmpty()
  @IsString()
  @MaxLength(200)
  bouquetName!: string;

  @IsOptional()
  @IsString()
  @MaxLength(500)
  bouquetImage?: string;

  @ValidateIf((o) => o.productType === ProductType.CUSTOM)
  @IsArray()
  @ArrayMinSize(1, { message: 'Une composition personnalisée doit contenir au moins un produit' })
  @ArrayMaxSize(50)
  @ValidateNested({ each: true })
  @Type(() => CustomCompositionItemDto)
  customComposition?: CustomCompositionItemDto[];

  @IsInt()
  @Min(1)
  @Max(100)
  quantity!: number;

  @IsNumber()
  @Min(0)
  unitPrice!: number;

  @IsOptional()
  @ValidateNested()
  @Type(() => SaveBouquetDto)
  saveBouquet?: SaveBouquetDto;
}

export class PublicOrderItemDto extends OmitType(OrderItemDto, ['saveBouquet'] as const) {}

export class CreateOrderDto {
  /** Sans choix, espèces à la remise. L'API refuse ce qui n'est pas proposé. */
  @IsOptional()
  @IsEnum(PaymentChoice, { message: 'Moyen de paiement inconnu' })
  paymentChoice?: PaymentChoice;

  /** Créé par le site à l'ouverture du tunnel. */
  @IsUUID()
  clientRequestId!: string;

  @IsString()
  @IsNotEmpty()
  @MaxLength(100)
  customerName!: string;

  @LowerEmail()
  @IsEmail()
  @MaxLength(254)
  customerEmail!: string;

  @BuyerPhone()
  customerPhone!: string;

  @IsOptional()
  @IsBoolean()
  isGift?: boolean;

  @ValidateIf((o: CreateOrderDto) => !!o.isGift && (o.deliveryType === DeliveryType.LIVRAISON || isGiven(o.recipientName)))
  @IsString()
  @IsNotEmpty({ message: 'Indiquez le nom de la personne qui reçoit' })
  @MaxLength(100)
  recipientName?: string;

  @ValidateIf((o: CreateOrderDto) => !!o.isGift && (o.deliveryType === DeliveryType.LIVRAISON || !!o.recipientPhone))
  @LocalPhone()
  recipientPhone?: string;

  @IsOptional()
  @IsString()
  @MaxLength(300, { message: 'Le mot de la carte ne dépasse pas 300 caractères' })
  cardMessage?: string;

  @IsOptional()
  @IsBoolean()
  cardAnonymous?: boolean;

  @IsEnum(DeliveryType)
  deliveryType!: DeliveryType;

  /** La boutique de retrait. Une livraison suit sa zone. */
  @ValidateIf((o: CreateOrderDto) => o.deliveryType === DeliveryType.MAGASIN)
  @IsEnum(Shop, { message: 'Choisissez la boutique de retrait' })
  @ApiProperty({ enum: Shop, enumName: 'Shop', required: false })
  shop?: Shop;

  /** Le total affiché au client : refusé s'il a changé entre-temps. */
  @IsOptional()
  @IsNumber({ maxDecimalPlaces: 3 })
  @Min(0)
  expectedTotal?: number;

  @IsString()
  @IsOptional()
  @MaxLength(300)
  deliveryAddress?: string;

  @Matches(DATE_PATTERN, { message: 'Date attendue au format AAAA-MM-JJ' })
  @IsDateString({ strict: true }, { message: 'Cette date n’existe pas' })
  deliveryDate!: string;

  @IsUUID(undefined, { message: 'Choisissez un créneau' })
  slotId!: string;

  @IsString()
  @IsOptional()
  @MaxLength(500)
  deliveryNotes?: string;

  @ValidateIf((o) => o.deliveryType === DeliveryType.LIVRAISON)
  @IsString()
  @IsNotEmpty({ message: 'La zone de livraison est requise' })
  @MaxLength(100)
  deliveryZone?: string;

  @IsArray()
  @ArrayMinSize(1)
  @ArrayMaxSize(30)
  @ValidateNested({ each: true })
  @Type(() => PublicOrderItemDto)
  items!: PublicOrderItemDto[];
}
