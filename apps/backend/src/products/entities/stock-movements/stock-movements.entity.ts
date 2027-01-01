import { User } from '../../../users/entities/user.entity';
import { Check, Index,
  Column,
  CreateDateColumn,
  Entity,
  JoinColumn,
  ManyToOne,
  PrimaryGeneratedColumn,
} from 'typeorm';
import { Product } from '../product.entity';

export type MovementType = 'IN' | 'OUT' | 'ADJUSTMENT';

@Entity('stock_movements')
@Check('CHK_stock_movements_positive', '"quantity" >= 0 AND "previous_quantity" >= 0 AND "new_quantity" >= 0')
@Index('IDX_stock_movements_product_created', ['productId', 'createdAt'])
@Index('IDX_stock_movements_reference', ['referenceType', 'referenceId'])
export class StockMovement {
  @PrimaryGeneratedColumn('uuid')
  id!: string;

  @Column({ name: 'product_id' })
  productId!: string;

  @ManyToOne(() => Product, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'product_id' })
  product!: Product;

  @Column({ name: 'movement_type', type: 'varchar', length: 20 })
  movementType!: MovementType;

  @Column({ type: 'int' })
  quantity!: number;

  @Column({ name: 'previous_quantity', type: 'int' })
  previousQuantity!: number;

  @Column({ name: 'new_quantity', type: 'int' })
  newQuantity!: number;

  @Column({ type: 'varchar', length: 255, nullable: true })
  reason?: string;

  @Column({ name: 'reference_type', type: 'varchar', length: 50, nullable: true })
  referenceType?: string;

  @Column({ name: 'reference_id', type: 'uuid', nullable: true })
  referenceId?: string;

  @Column({ name: 'created_by', type: 'uuid', nullable: true })
  createdById?: string;

  @ManyToOne(() => User, { onDelete: 'SET NULL', nullable: true })
  @JoinColumn({ name: 'created_by' })
  createdBy?: User;

  @CreateDateColumn({ name: 'created_at' })
  createdAt!: Date;
}