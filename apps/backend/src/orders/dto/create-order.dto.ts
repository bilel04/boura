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
  ValidateNested,
} from 'class-validator';
import { Column } from 'typeorm';
import { ProductType } from '../entities/order-item.entity';
import { DeliveryType } from '../entities/order.entity';
import { ValidateIf } from 'class-validator';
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
  @IsUUID()
  @IsOptional()
  bouquetId?: string;

  @Column({
    name: 'bouquet_name',
  })
  @IsNotEmpty()
  @IsString()
  bouquetName!: string;

  @Column({ name: 'bouquet_image' })
  @IsOptional()
  @IsString()
  bouquetImage?: string;

  @Column({ name: 'custom_composition' })
  @IsArray()
  @ValidateNested({ each: true })
  @Type(() => CustomCompositionItemDto)
  @IsOptional()
  customComposition?: CustomCompositionItemDto[];

  @IsNumber()
  @Min(1)
  quantity!: number;

  @Column({ type: 'decimal', precision: 10, scale: 2, name: 'unit_price' })
  @IsNumber()
  @Min(0)
  unitPrice!: number;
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
    message: 'Format téléphone invalide. Ex: 23 345 678',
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

  @IsNotEmpty()
  @IsNumber()
  @Min(0)
  deliveryPrice!: number;

  // Items optionnels — requis uniquement pour les commandes client (ArrayMinSize conditionnel)
  @IsArray()
  @IsOptional()
  @ValidateNested({ each: true })
  @Type(() => OrderItemDto)
  items?: OrderItemDto[];

  @Column({ type: 'decimal', precision: 10, scale: 2, name: 'total_amount' })
  @IsNumber()
  @Min(0)
  totalAmount!: number;
}
