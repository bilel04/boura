import { Shop } from '../../common/shop';
import { Check, Index,
  Unique,
  Entity,
  PrimaryGeneratedColumn,
  Column,
  OneToMany,
  ManyToOne,
  JoinColumn,
  CreateDateColumn,
  UpdateDateColumn,
  BeforeInsert,
} from 'typeorm';
import { OrderItem } from './order-item.entity';
import { DeliverySlot } from '../../slots/entities/delivery-slot.entity';
import * as crypto from 'crypto';
import { OrderPayment } from './order-payment.entity';
import { PaymentStatus } from '../enums/payment-status.enum';
import { decimalTransformer } from '../../common/decimal.transformer';
import { openToken, sealToken } from '../tracking-token.vault';

export enum OrderStatus {
  DRAFT = 'DRAFT',
  PENDING = 'PENDING',
  /** Paiement d'avance attendu : la place est réservée jusqu'à l'échéance. */
  AWAITING_PAYMENT = 'AWAITING_PAYMENT',
  CONFIRMED = 'CONFIRMED',
  PREPARING = 'PREPARING',
  READY = 'READY',
  DELIVERED = 'DELIVERED',
  CANCELLED = 'CANCELLED',
}

export interface OrderStatusEvent {
  status: OrderStatus;
  changedAt: string;
  note?: string;
  /** Compte qui a fait le changement ; absent pour le site. */
  by?: string;
}

/** Comment le client a choisi de payer sur le site. Vide pour une saisie de l'équipe. */
export enum PaymentChoice {
  CASH = 'CASH',
  SHOP = 'SHOP',
  BANK_TRANSFER = 'BANK_TRANSFER',
  MONEY_TRANSFER = 'MONEY_TRANSFER',
}

export enum DeliveryType {
  MAGASIN = 'MAGASIN',
  LIVRAISON = 'LIVRAISON',
}

export enum OrderSource {
  APP = 'APP',
  PHONE = 'PHONE',
  MAGASIN = 'MAGASIN',
  FACEBOOK = 'FACEBOOK',
  INSTAGRAM = 'INSTAGRAM',
}

/** PostgreSQL rend `09:00:00` ; l'API parle en `HH:MM`. */
const HOUR_MINUTE = {
  to: (value: string | null | undefined) => value,
  from: (value: string | null) => value?.slice(0, 5) ?? null,
};

@Entity('orders')
@Check('CHK_orders_positive', '"delivery_price" >= 0 AND "total_amount" >= 0 AND "discount_amount" >= 0 AND "final_amount" >= 0 AND "paid_amount" >= 0 AND "deposit_amount" >= 0 AND "refunded_amount" >= 0')
@Index('IDX_orders_created_at', ['createdAt'])
@Index('IDX_orders_status_created_at', ['status', 'createdAt'])
@Index('IDX_orders_delivery_date', ['deliveryDate'])
@Index('IDX_orders_slot_date', ['slotId', 'deliveryDate'])
@Unique('UQ_orders_client_request_id', ['clientRequestId'])
export class Order {
  @PrimaryGeneratedColumn('uuid')
  id!: string;

  @Column({ unique: true, name: 'order_number' })
  orderNumber!: string;

  /** Chiffré dans la base quand une clé est donnée : ne jamais le chercher par SQL. */
  @Column({ unique: true, name: 'verification_token', transformer: { to: sealToken, from: openToken } })
  verificationToken!: string;

  // Informations client
  @Column({ name: 'customer_name' })
  customerName!: string;

  @Column({ name: 'customer_email' })
  customerEmail!: string;

  @Column({ name: 'customer_phone' })
  customerPhone!: string;

  // Livraison
  @Column({
    type: 'enum',
    enum: DeliveryType,
    default: DeliveryType.LIVRAISON,
    name: 'delivery_type',
  })
  deliveryType!: DeliveryType;

  /** Le bouquet est remis à quelqu'un d'autre que l'acheteur. */
  @Column({ type: 'boolean', name: 'is_gift', default: false })
  isGift!: boolean;

  @Column({ type: 'varchar', length: 100, name: 'recipient_name', nullable: true })
  recipientName?: string | null;

  @Column({ type: 'varchar', length: 20, name: 'recipient_phone', nullable: true })
  recipientPhone?: string | null;

  @Column({ type: 'varchar', length: 300, name: 'card_message', nullable: true })
  cardMessage?: string | null;

  /** La carte ne dit pas qui offre. */
  @Column({ type: 'boolean', name: 'card_anonymous', default: false })
  cardAnonymous!: boolean;

  /** Identifiant créé par le site : une même validation ne crée qu'une commande. */
  @Column({ type: 'uuid', name: 'client_request_id', nullable: true })
  clientRequestId?: string | null;

  @Column({ type: 'varchar', length: 64, name: 'client_request_hash', nullable: true, select: false })
  clientRequestHash?: string | null;

  /** Le motif d'annulation, tel que le client le lit ; effacé avec les autres données. */
  @Column({ type: 'varchar', length: 500, name: 'cancel_reason', nullable: true })
  cancelReason?: string | null;

  /** Les fleurs sont sorties du stock. */
  @Column({ name: 'stock_taken_at', type: 'timestamp', nullable: true })
  stockTakenAt?: Date | null;

  /** Livrée ou annulée. */
  @Column({ name: 'closed_at', type: 'timestamp', nullable: true })
  closedAt?: Date | null;

  @Column({ type: 'text', name: 'delivery_address', nullable: true })
  deliveryAddress?: string;

  @Column({ type: 'date', name: 'delivery_date' })
  deliveryDate!: Date;

  @Column({ type: 'time', name: 'delivery_time', nullable: true, transformer: HOUR_MINUTE })
  deliveryTime?: string;

  /** Créneau réservé. Les heures sont copiées : modifier la semaine type ne change pas une promesse. */
  /** L'atelier qui prépare : la boutique du créneau, ou de la zone à défaut. */
  @Column({ type: 'varchar', length: 20, default: Shop.MIDOUN })
  shop!: Shop;

  @Column({ type: 'uuid', name: 'slot_id', nullable: true })
  slotId?: string | null;

  @ManyToOne(() => DeliverySlot, { nullable: true })
  @JoinColumn({ name: 'slot_id' })
  slot?: DeliverySlot;

  @Column({ type: 'time', name: 'slot_start', nullable: true, transformer: HOUR_MINUTE })
  slotStart?: string | null;

  @Column({ type: 'time', name: 'slot_end', nullable: true, transformer: HOUR_MINUTE })
  slotEnd?: string | null;

  @Column({ type: 'text', name: 'delivery_notes', nullable: true })
  deliveryNotes?: string;

  @Column({
    name: 'delivery_zone',
  })
  deliveryZone?: string;

  @Column({
    type: 'decimal',
    precision: 10,
    scale: 2,
    name: 'delivery_price',
    transformer: decimalTransformer,
  })
  deliveryPrice!: number;

  // Montant
  @Column({ type: 'decimal', precision: 10, scale: 2, name: 'total_amount', transformer: decimalTransformer })
  totalAmount!: number;

  // Statut
  @Column({
    type: 'enum',
    enum: OrderStatus,
    default: OrderStatus.PENDING,
  })
  status!: OrderStatus;

  @Column({
    type: 'jsonb',
    name: 'status_history',
    default: [],
    select: false,
  })
  statusHistory?: OrderStatusEvent[];

  @Column({ type: 'varchar', length: 20, name: 'payment_choice', nullable: true })
  paymentChoice?: PaymentChoice | null;

  /** Passé cette heure, une commande toujours impayée est annulée. */
  @Column({ name: 'payment_due_at', type: 'timestamptz', nullable: true })
  paymentDueAt?: Date | null;

  // Statut de paiement
  @Column({
    type: 'enum',
    enum: PaymentStatus,
    default: PaymentStatus.PENDING,
    name: 'payment_status',
  })
  paymentStatus!: PaymentStatus;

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
    type: 'text',
    name: 'discount_notes',
    nullable: true,
  })
  discountNotes?: string;

  @Column({
    type: 'decimal',
    precision: 10,
    scale: 2,
    name: 'final_amount',
    default: 0,
    transformer: decimalTransformer,
  })
  finalAmount!: number;

  @Column({
    type: 'decimal',
    precision: 10,
    scale: 2,
    name: 'paid_amount',
    default: 0,
    transformer: decimalTransformer,
  })
  paidAmount!: number;

  @Column({
    type: 'decimal',
    precision: 10,
    scale: 2,
    name: 'deposit_amount',
    default: 0,
    transformer: decimalTransformer,
  })
  depositAmount!: number;

  @Column({
    type: 'decimal',
    precision: 10,
    scale: 2,
    name: 'refunded_amount',
    default: 0,
    transformer: decimalTransformer,
  })
  refundedAmount!: number;

  /** Annulée avec « rembourser plus tard » : de l'argent reste à rendre. */
  @Column({ type: 'boolean', name: 'refund_pending', default: false })
  refundPending!: boolean;

  /** Clôture sans (autre) remboursement d'une commande « à rembourser ». */
  @Column({ name: 'refund_closed_reason', type: 'text', nullable: true })
  refundClosedReason?: string | null;

  @Column({ name: 'refund_closed_by', type: 'uuid', nullable: true })
  refundClosedBy?: string | null;

  @Column({ name: 'refund_closed_at', type: 'timestamp', nullable: true })
  refundClosedAt?: Date | null;

  // Relations
  @OneToMany(() => OrderItem, (item) => item.order, {
    eager: true,
    cascade: true,
  })
  items!: OrderItem[];

  @OneToMany(() => OrderPayment, (payment) => payment.order)
  payments!: OrderPayment[];

  @Column({
    type: 'varchar',
    length: 20,
    name: 'order_source',
    default: OrderSource.APP,
  })
  orderSource!: OrderSource;

  @Column({ type: 'text', name: 'notes', nullable: true })
  notes?: string;

  @Column({ type: 'varchar', length: 300, name: 'workshop_note', nullable: true })
  workshopNote?: string | null;

  @Column({
    type: 'uuid',
    name: 'created_by',
    nullable: true,
    default: null,
  })
  createdBy?: string | null;

  @CreateDateColumn({ name: 'created_at' })
  createdAt!: Date;

  @UpdateDateColumn({ name: 'updated_at' })
  updatedAt?: Date;

  // Hook: Générer order_number unique
  @BeforeInsert()
  generateOrderNumber() {
    if (!this.orderNumber) {
      const date = new Date();
      const dateStr = date.toISOString().slice(0, 10).replace(/-/g, '');
      // crypto.randomBytes → 16^6 ≈ 16M possibilités/jour vs 1 000 avec Math.random()
      const random = crypto.randomBytes(3).toString('hex').toUpperCase();
      this.orderNumber = `BOU-${dateStr}-${random}`;
    }
  }

  /**
   * Générer token de vérification avant insertion
   */
  @BeforeInsert()
  generateVerificationToken() {
    if (!this.verificationToken) {
      this.verificationToken = crypto.randomBytes(32).toString('hex');
    }
  }
}
