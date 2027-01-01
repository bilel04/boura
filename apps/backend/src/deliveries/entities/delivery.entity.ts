import { Check, Column, CreateDateColumn, Entity, Index, JoinColumn, ManyToOne, PrimaryGeneratedColumn } from 'typeorm';
import { decimalTransformer } from '../../common/decimal.transformer';
import { Order } from '../../orders/entities/order.entity';
import { User } from '../../users/entities/user.entity';

export enum DeliveryStatus {
  ASSIGNED = 'ASSIGNED',
  /** Partie : l'arrêt ne bouge plus. */
  OUT = 'OUT',
  DELIVERED = 'DELIVERED',
  FAILED = 'FAILED',
}

export enum FailureReason {
  NOBODY = 'NOBODY',
  ADDRESS_NOT_FOUND = 'ADDRESS_NOT_FOUND',
  REFUSED = 'REFUSED',
  NO_CASH = 'NO_CASH',
  OTHER = 'OTHER',
  /** Arrêt repris par la boutique à un livreur dont l'accès est fermé. */
  RECALLED = 'RECALLED',
}

const HOUR_MINUTE = {
  to: (value: string | null | undefined) => value,
  from: (value: string | null) => value?.slice(0, 5) ?? null,
};

/** Un arrêt d'une tournée. Un échec reste : la commande replanifiée en reçoit un autre. */
@Entity('deliveries')
@Check('CHK_deliveries_positive', '"collected" >= 0')
@Index('IDX_deliveries_courier_date', ['courierId', 'date'])
@Index('IDX_deliveries_order_id', ['orderId'])
// Une commande n'a qu'un arrêt à faire ou fait : ni deux livreurs, ni deux remises
@Index('UQ_deliveries_open_order', ['orderId'], { unique: true, where: `status <> 'FAILED'` })
export class Delivery {
  @PrimaryGeneratedColumn('uuid')
  id!: string;

  @Column({ type: 'uuid', name: 'order_id' })
  orderId!: string;

  @ManyToOne(() => Order, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'order_id' })
  order?: Order;

  @Column({ type: 'uuid', name: 'courier_id' })
  courierId!: string;

  @ManyToOne(() => User)
  @JoinColumn({ name: 'courier_id' })
  courier?: User;

  /** Le jour et le créneau de la tournée, copiés à l'affectation. */
  @Column({ type: 'date' })
  date!: string;

  @Column({ type: 'time', name: 'slot_start', nullable: true, transformer: HOUR_MINUTE })
  slotStart?: string | null;

  @Column({ type: 'time', name: 'slot_end', nullable: true, transformer: HOUR_MINUTE })
  slotEnd?: string | null;

  @Column({ type: 'integer' })
  position!: number;

  @Column({ type: 'varchar', length: 20, default: DeliveryStatus.ASSIGNED })
  status!: DeliveryStatus;

  @Column({ type: 'varchar', length: 100, name: 'delivered_to', nullable: true })
  deliveredTo?: string | null;

  @Column({ type: 'varchar', length: 30, name: 'failure_reason', nullable: true })
  failureReason?: FailureReason | null;

  @Column({ type: 'varchar', length: 300, name: 'failure_note', nullable: true })
  failureNote?: string | null;

  /** Espèces reçues à la porte. */
  @Column({ type: 'decimal', precision: 10, scale: 2, default: 0, transformer: decimalTransformer })
  collected!: number;

  @Column({ type: 'timestamptz', name: 'departed_at', nullable: true })
  departedAt?: Date | null;

  /** Remise ou échec, à l'heure du téléphone quand elle est plausible. */
  @Column({ type: 'timestamptz', name: 'closed_at', nullable: true })
  closedAt?: Date | null;

  /** Une action renvoyée après une coupure porte le même identifiant : elle ne compte qu'une fois. */
  @Column({ type: 'uuid', name: 'depart_action_id', nullable: true })
  departActionId?: string | null;

  @Column({ type: 'uuid', name: 'close_action_id', nullable: true })
  closeActionId?: string | null;

  @CreateDateColumn({ name: 'created_at', type: 'timestamptz' })
  createdAt!: Date;
}
