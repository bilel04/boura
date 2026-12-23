import { OmitType } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import {
  ArrayMinSize,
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
import { DeliveryType } from '../entities/order.entity';
import { DATE_PATTERN } from '../../slots/dto/slot.dto';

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
  bouquetName!: string;

  @IsOptional()
  @IsString()
  bouquetImage?: string;

  @ValidateIf((o) => o.productType === ProductType.CUSTOM)
  @IsArray()
  @ArrayMinSize(1, { message: 'Une composition personnalisée doit contenir au moins un produit' })
  @ValidateNested({ each: true })
  @Type(() => CustomCompositionItemDto)
  customComposition?: CustomCompositionItemDto[];

  @IsInt()
  @Min(1)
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
  @IsString()
  customerName!: string;

  @IsEmail()
  customerEmail!: string;

  @Matches(/^\d{2}\s?\d{3}\s?\d{3}$/, {
    message: 'Format téléphone invalide. Ex: 23345678',
  })
  customerPhone!: string;

  @IsEnum(DeliveryType)
  deliveryType!: DeliveryType;

  @IsString()
  @IsOptional()
  deliveryAddress?: string;

  @Matches(DATE_PATTERN, { message: 'Date attendue au format AAAA-MM-JJ' })
  @IsDateString({ strict: true }, { message: 'Cette date n’existe pas' })
  deliveryDate!: string;

  @IsUUID(undefined, { message: 'Choisissez un créneau' })
  slotId!: string;

  @IsString()
  @IsOptional()
  deliveryNotes?: string;

  @ValidateIf((o) => o.deliveryType === DeliveryType.LIVRAISON)
  @IsString()
  @IsNotEmpty({ message: 'La zone de livraison est requise' })
  deliveryZone?: string;

  @IsArray()
  @ArrayMinSize(1)
  @ValidateNested({ each: true })
  @Type(() => PublicOrderItemDto)
  items!: PublicOrderItemDto[];
}
