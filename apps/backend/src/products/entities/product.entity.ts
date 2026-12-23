import { Transform } from 'class-transformer';
import {
  Entity,
  PrimaryGeneratedColumn,
  Column,
  CreateDateColumn,
  UpdateDateColumn,
} from 'typeorm';

@Entity('products')
export class Product {
  @PrimaryGeneratedColumn('uuid')
  id!: string;

  @Column()
  name!: string;

  @Column({ type: 'text' })
  description?: string;

  @Column({ type: 'decimal', precision: 10, scale: 2 })
  @Transform(({ value }) => parseFloat(value))
  price!: number;

  @Column({ type: 'int', default: 0, name: 'stock_quantity' })
  stockQuantity!: number;

  @Column({ type: 'int', name: 'max_stock', nullable: true })
  maxStock?: number | null;

  @Column({ type: 'int', default: 10, name: 'stock_alert_threshold' })
  stockAlertThreshold!: number;

  @Column({ default: 'PIECE' })
  unit!: string;

  @Column({ type: 'jsonb', nullable: true })
  images?: string[]; // Array d'URLs

  @Column({ default: true, name: 'is_available' })
  isAvailable!: boolean;

  @CreateDateColumn({ name: 'created_at' })
  createdAt!: Date;

  @UpdateDateColumn({ name: 'updated_at' })
  updatedAt?: Date;

  // Helper: Stock faible ?
  get isLowStock(): boolean {
    return this.stockQuantity <= this.stockAlertThreshold;
  }

  // Helper: En stock ?
  get isInStock(): boolean {
    return this.stockQuantity > 0;
  }
}
