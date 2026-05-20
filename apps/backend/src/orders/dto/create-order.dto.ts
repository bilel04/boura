import { Type } from 'class-transformer';
import {
  ArrayMinSize,
  IsArray,
  IsDateString,
  IsEmail,
  IsEnum,
  IsNotEmpty,
  IsNumber,
  IsOptional,
  IsString,
  IsUUID,
  Matches,
  Min,
  ValidateIf,
  ValidateNested,
} from 'class-validator';
import { Column } from 'typeorm';
import { ProductType } from '../entities/order-item.entity';
import { DeliveryType } from '../entities/order.entity';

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
  @Column({ name: 'product_id' })
  @IsUUID()
  productId!: string;

  @Column({ name: 'product_name' })
  @IsString()
  productName!: string;

  @IsNumber()
  @Min(1)
  quantity!: number;

  @Column({ type: 'decimal', precision: 10, scale: 2, name: 'unit_price' })
  @IsNumber()
  @Min(0)
  unitPrice!: number;
}

export class OrderItemDto {
  @Column({
    type: 'enum',
    enum: ProductType,
    name: 'product_type',
  })
  @IsEnum(ProductType)
  productType!: ProductType;

  @Column({ name: 'bouquet_id' })
  @ValidateIf((o) => o.productType === ProductType.BOUQUET)
  @IsUUID()
  @IsNotEmpty({ message: 'bouquetId est requis pour un article de type BOUQUET' })
  bouquetId?: string;

  @Column({ name: 'bouquet_name' })
  @IsNotEmpty()
  @IsString()
  bouquetName!: string;

  @Column({ name: 'bouquet_image' })
  @IsOptional()
  @IsString()
  bouquetImage?: string;

  @Column({ name: 'custom_composition' })
  @ValidateIf((o) => o.productType === ProductType.CUSTOM)
  @IsArray()
  @ArrayMinSize(1, { message: 'Une composition personnalisée doit contenir au moins un produit' })
  @ValidateNested({ each: true })
  @Type(() => CustomCompositionItemDto)
  customComposition?: CustomCompositionItemDto[];

  @IsNumber()
  @Min(1)
  quantity!: number;

  @Column({ type: 'decimal', precision: 10, scale: 2, name: 'unit_price' })
  @IsNumber()
  @Min(0)
  unitPrice!: number;

  @IsOptional()
  @ValidateNested()
  @Type(() => SaveBouquetDto)
  saveBouquet?: SaveBouquetDto;
}

export class CreateOrderDto {
  @Column({ name: 'customer_name' })
  @IsString()
  customerName!: string;

  @Column({ name: 'customer_email' })
  @IsEmail()
  customerEmail!: string;

  @Column({ name: 'customer_phone' })
  @Matches(/^\d{2}\s?\d{3}\s?\d{3}$/, {
    message: 'Format téléphone invalide. Ex: 23345678',
  })
  customerPhone!: string;

  @Column({
    type: 'enum',
    enum: DeliveryType,
    name: 'delivery_type',
  })
  @IsEnum(DeliveryType)
  deliveryType!: DeliveryType;

  @Column({ name: 'delivery_address' })
  @IsString()
  @IsOptional()
  deliveryAddress?: string;

  @Column({ name: 'delivery_date' })
  @IsDateString()
  deliveryDate!: string;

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

  // Items optionnels — requis uniquement pour les commandes client (ArrayMinSize conditionnel)
  @IsArray()
  @IsOptional()
  @ValidateNested({ each: true })
  @Type(() => OrderItemDto)
  items?: OrderItemDto[];
}
