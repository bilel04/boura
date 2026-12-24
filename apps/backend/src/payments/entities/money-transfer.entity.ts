import {
  Column, CreateDateColumn, Entity, Index, JoinColumn, ManyToOne, PrimaryGeneratedColumn, UpdateDateColumn,
} from 'typeorm';
import { Order } from '../../orders/entities/order.entity';

export enum TransferService {
  WESTERN_UNION = 'WESTERN_UNION',
  MONEYGRAM = 'MONEYGRAM',
}

export enum TransferStatus {
  DECLARED = 'DECLARED',
  COLLECTED = 'COLLECTED',
  REJECTED = 'REJECTED',
}

/** Un mandat annoncé par l'acheteur, à retirer à l'agence. */
@Entity('money_transfers')
@Index('IDX_money_transfers_order_id', ['orderId'])
export class MoneyTransfer {
  @PrimaryGeneratedColumn('uuid')
  id!: string;

  @Column({ type: 'uuid', name: 'order_id' })
  orderId!: string;

  @ManyToOne(() => Order, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'order_id' })
  order?: Order;

  @Column({ type: 'varchar', length: 20 })
  service!: TransferService;

  /**
   * Permet de retirer l'argent : visible de l'admin seul, jamais dans un e-mail,
   * une alerte ou un journal. Réduite à ses quatre derniers caractères une fois
   * l'argent reçu.
   */
  @Column({ type: 'varchar', length: 40, nullable: true })
  reference!: string | null;

  @Column({ type: 'varchar', length: 100, name: 'sender_name', nullable: true })
  senderName!: string | null;

  @Column({ type: 'varchar', length: 60, nullable: true })
  country?: string | null;

  @Column({ type: 'varchar', length: 12, default: TransferStatus.DECLARED })
  status!: TransferStatus;

  @Column({ type: 'uuid', name: 'payment_id', nullable: true })
  paymentId?: string | null;

  @Column({ type: 'uuid', name: 'handled_by', nullable: true })
  handledBy?: string | null;

  @Column({ type: 'timestamptz', name: 'handled_at', nullable: true })
  handledAt?: Date | null;

  @Column({ type: 'varchar', length: 300, name: 'rejection_reason', nullable: true })
  rejectionReason?: string | null;

  @CreateDateColumn({ name: 'created_at', type: 'timestamptz' })
  createdAt!: Date;

  @UpdateDateColumn({ name: 'updated_at', type: 'timestamptz' })
  updatedAt!: Date;
}
