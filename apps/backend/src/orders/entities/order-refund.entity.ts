import { Shop } from '../../common/shop';
import { Check, Column, Entity, Index, JoinColumn, ManyToOne, PrimaryGeneratedColumn, Unique } from 'typeorm';
import { decimalTransformer } from '../../common/decimal.transformer';
import { Order } from './order.entity';

/** Argent rendu en espèces. Une erreur de saisie s'annule : la ligne reste. */
@Entity('order_refunds')
@Check('CHK_order_refunds_positive', '"amount" >= 0')
@Unique('UQ_order_refunds_request_id', ['requestId'])
@Index('IDX_order_refunds_order_id', ['orderId'])
@Index('IDX_order_refunds_refunded_at', ['refundedAt'])
export class OrderRefund {
  @PrimaryGeneratedColumn('uuid', { primaryKeyConstraintName: 'PK_order_refunds' })
  id!: string;

  @Column({ type: 'uuid', name: 'order_id' })
  orderId!: string;

  @ManyToOne(() => Order, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'order_id', foreignKeyConstraintName: 'FK_order_refunds_order' })
  order!: Order;

  @Column({ type: 'decimal', precision: 10, scale: 2, transformer: decimalTransformer })
  amount!: number;

  /** La caisse d'où l'argent est sorti. */
  @Column({ type: 'varchar', length: 20, default: Shop.MIDOUN })
  shop!: Shop;

  @Column({ type: 'text' })
  reason!: string;

  /** Qui a reçu l'argent, si ce n'est pas l'acheteur. */
  @Column({ type: 'varchar', length: 120, name: 'handed_to', nullable: true })
  handedTo?: string | null;

  /** Choisi par l'écran : la même validation ne rembourse qu'une fois. */
  @Column({ type: 'uuid', name: 'request_id' })
  requestId!: string;

  @Column({ type: 'uuid', name: 'created_by', nullable: true })
  createdBy?: string | null;

  @Column({ type: 'timestamp', name: 'refunded_at', default: () => 'CURRENT_TIMESTAMP' })
  refundedAt!: Date;

  /** L'argent était à rendre quand l'écriture a été faite : l'annuler le remet à rendre. */
  @Column({ name: 'was_pending', type: 'boolean', default: false })
  wasPending!: boolean;

  @Column({ type: 'timestamp', name: 'voided_at', nullable: true })
  voidedAt?: Date | null;

  @Column({ type: 'uuid', name: 'voided_by', nullable: true })
  voidedBy?: string | null;

  @Column({ type: 'text', name: 'void_reason', nullable: true })
  voidReason?: string | null;
}
