import { Check, Index,
  Entity,
  PrimaryGeneratedColumn,
  Column,
  ManyToOne,
  JoinColumn,
  CreateDateColumn,
} from 'typeorm';
import { Order } from './order.entity';
import { decimalTransformer } from '../../common/decimal.transformer';

export enum ProductType {
  BOUQUET = 'BOUQUET',
  CUSTOM = 'CUSTOM',
}

@Entity('order_items')
@Check('CHK_order_items_positive', '"unit_price" >= 0 AND "subtotal" >= 0 AND "quantity" > 0')
@Index('IDX_order_items_order_id', ['orderId'])
@Index('IDX_order_items_bouquet_id', ['bouquetId'])
export class OrderItem {
  @PrimaryGeneratedColumn('uuid')
  id!: string;

  @ManyToOne(() => Order, (order) => order.items, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'order_id' })
  order!: Order;

  @Column({ name: 'order_id' })
  orderId!: string;

  @Column({
    type: 'enum',
    enum: ProductType,
    name: 'product_type',
    default: ProductType.BOUQUET,
  })
  productType!: ProductType;

  @Column({ name: 'bouquet_id', nullable: true })
  bouquetId?: string;

  @Column({ name: 'bouquet_name' })
  bouquetName!: string;

  @Column({ name: 'bouquet_image', nullable: true })
  bouquetImage?: string;

  // Composition custom (si CUSTOM)
  @Column({ type: 'jsonb', nullable: true, name: 'custom_composition' })
  customComposition?: {
    productId: string;
    productName: string;
    quantity: number;
    unitPrice: number;
  }[];

  // Prix et quantité
  @Column({ type: 'int', default: 1 })
  quantity!: number;

  @Column({ type: 'decimal', precision: 10, scale: 2, name: 'unit_price', transformer: decimalTransformer })
  unitPrice!: number;

  @Column({ type: 'decimal', precision: 10, scale: 2, transformer: decimalTransformer })
  subtotal!: number;

  @CreateDateColumn({ name: 'created_at' })
  createdAt!: Date;
}
