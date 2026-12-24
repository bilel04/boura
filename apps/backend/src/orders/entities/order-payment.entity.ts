import { Shop } from '../../common/shop';
import { Index,
  Entity,
  PrimaryGeneratedColumn,
  Column,
  ManyToOne,
  JoinColumn,
  CreateDateColumn,
} from 'typeorm';
import { Order } from './order.entity';
import { PaymentStatus } from '../enums/payment-status.enum';
import { decimalTransformer } from '../../common/decimal.transformer';

export enum PaymentMethod {
  CASH = 'CASH',
  CARD = 'CARD',
  VIREMENT = 'VIREMENT',
  CHEQUE = 'CHEQUE',
  WESTERN_UNION = 'WESTERN_UNION',
  MONEYGRAM = 'MONEYGRAM',
}

export enum PaymentType {
  DEPOSIT = 'DEPOSIT', // acompte — pris avant la confirmation
  PAYMENT = 'PAYMENT', // paiement normal (partiel ou total)
}

@Entity('order_payments')
@Index('IDX_order_payments_order_id', ['orderId'])
@Index('IDX_order_payments_paid_at', ['paidAt'])
export class OrderPayment {
  @PrimaryGeneratedColumn('uuid')
  id!: string;

  @Column({ type: 'uuid', name: 'order_id' })
  orderId!: string;

  @ManyToOne(() => Order, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'order_id' })
  order!: Order;

  @Column({ type: 'decimal', precision: 10, scale: 2, name: 'amount', transformer: decimalTransformer })
  amount!: number;

  @Column({
    type: 'decimal',
    precision: 10,
    scale: 2,
    name: 'discount_amount',
    default: 0,
    transformer: decimalTransformer,
  })
  discountAmount!: number;

  @Column({
    type: 'varchar',
    length: 30,
    name: 'payment_method',
    default: PaymentMethod.CASH,
  })
  paymentMethod!: PaymentMethod;

  @Column({
    type: 'varchar',
    length: 20,
    name: 'payment_type',
    default: PaymentType.PAYMENT,
  })
  paymentType!: PaymentType;

  @Column({
    type: 'varchar',
    length: 20,
    name: 'payment_status',
  })
  paymentStatus!: PaymentStatus; 

  @Column({ type: 'text', nullable: true })
  notes?: string;

  /** La caisse où l'argent est entré. */
  @Column({ type: 'varchar', length: 20, default: Shop.MIDOUN })
  shop!: Shop;

  /** Qui a saisi l'encaissement ; vide pour l'historique. */
  @Column({ type: 'uuid', name: 'created_by', nullable: true })
  createdBy?: string | null;

  @Column({
    type: 'timestamp',
    name: 'paid_at',
    default: () => 'CURRENT_TIMESTAMP',
  })
  paidAt!: Date;

  @CreateDateColumn({ name: 'created_at' })
  createdAt!: Date;
}
