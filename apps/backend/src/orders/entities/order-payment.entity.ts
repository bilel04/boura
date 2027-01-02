import { Shop } from '../../common/shop';
import { Check, Index,
  Entity,
  PrimaryGeneratedColumn,
  Column,
  ManyToOne,
  JoinColumn,
  CreateDateColumn,
  Unique,
} from 'typeorm';
import { Exclude } from 'class-transformer';
import { Order } from './order.entity';
import { CashHandover } from '../../payments/entities/cash-handover.entity';
import { User } from '../../users/entities/user.entity';
import { PaymentStatus } from '../enums/payment-status.enum';
import { decimalTransformer } from '../../common/decimal.transformer';

export enum PaymentMethod {
  CASH = 'CASH',
  CARD = 'CARD',
  VIREMENT = 'VIREMENT',
  CHEQUE = 'CHEQUE',
  WESTERN_UNION = 'WESTERN_UNION',
  MONEYGRAM = 'MONEYGRAM',
  D17 = 'D17',
  MANDAT_POSTE = 'MANDAT_POSTE',
}

export enum PaymentType {
  DEPOSIT = 'DEPOSIT', // acompte — pris avant la confirmation
  PAYMENT = 'PAYMENT', // paiement normal (partiel ou total)
}

@Entity('order_payments')
@Check('CHK_order_payments_positive', '"amount" >= 0 AND "discount_amount" >= 0')
@Unique('UQ_order_payments_request_id', ['requestId'])
@Index('IDX_order_payments_order_id', ['orderId'])
@Index('IDX_order_payments_paid_at', ['paidAt'])
@Index('IDX_order_payments_with_courier', ['courierId'], { where: '"courier_id" IS NOT NULL AND "handover_id" IS NULL' })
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

  /** Encaissé par un livreur : l'argent est chez lui jusqu'à la remise de caisse. */
  @Column({ type: 'uuid', name: 'courier_id', nullable: true })
  courierId?: string | null;

  @ManyToOne(() => User, { nullable: true })
  @JoinColumn({ name: 'courier_id' })
  courier?: User;

  @Column({ type: 'uuid', name: 'handover_id', nullable: true })
  handoverId?: string | null;

  @ManyToOne(() => CashHandover, { nullable: true })
  @JoinColumn({ name: 'handover_id' })
  handover?: CashHandover;

  /** Une saisie de l'admin, un identifiant : la renvoyer n'encaisse pas deux fois. */
  @Exclude()
  @Column({ type: 'uuid', name: 'request_id', nullable: true })
  requestId?: string | null;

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
