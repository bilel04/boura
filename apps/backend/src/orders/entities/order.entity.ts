import {
  Entity,
  PrimaryGeneratedColumn,
  Column,
  OneToMany,
  CreateDateColumn,
  UpdateDateColumn,
  BeforeInsert,
} from 'typeorm';
import { OrderItem } from './order-item.entity';
import * as crypto from 'crypto';
import { OrderPayment } from './order-payment.entity';

export enum OrderStatus {
  DRAFT = 'DRAFT',
  PENDING = 'PENDING',
  CONFIRMED = 'CONFIRMED',
  PREPARING = 'PREPARING',
  READY = 'READY',
  DELIVERED = 'DELIVERED',
  CANCELLED = 'CANCELLED',
}

export enum PaymentStatus {
  PENDING = 'PENDING',
  PARTIAL = 'PARTIAL',
  PAID = 'PAID',
  FAILED = 'FAILED',
  REFUNDED = 'REFUNDED',
  CANCELLED = 'CANCELLED',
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

@Entity('orders')
export class Order {
  @PrimaryGeneratedColumn('uuid')
  id!: string;

  @Column({ unique: true, name: 'order_number' })
  orderNumber!: string;

  @Column({ unique: true, name: 'verification_token' })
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

  @Column({ type: 'text', name: 'delivery_address', nullable: true })
  deliveryAddress?: string;

  @Column({ type: 'date', name: 'delivery_date' })
  deliveryDate!: Date;

  @Column({ type: 'time', name: 'delivery_time', nullable: true })
  deliveryTime?: string;

  @Column({ type: 'text', name: 'delivery_notes', nullable: true })
  deliveryNotes?: string;

  @Column({
    name: 'delivery_zone',
  })
  deliveryZone?: string;

  @Column({
    name: 'delivery_price',
  })
  deliveryPrice!: number;

  // Montant
  @Column({ type: 'decimal', precision: 10, scale: 2, name: 'total_amount' })
  totalAmount!: number;

  // Statut
  @Column({
    type: 'enum',
    enum: OrderStatus,
    default: OrderStatus.PENDING,
  })
  status!: OrderStatus;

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
  })
  finalAmount!: number;

  @Column({
    type: 'decimal',
    precision: 10,
    scale: 2,
    name: 'paid_amount',
    default: 0,
  })
  paidAmount!: number;

  @Column({
    type: 'decimal',
    precision: 10,
    scale: 2,
    name: 'deposit_amount',
    default: 0,
  })
  depositAmount!: number;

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
      const random = Math.floor(Math.random() * 1000)
        .toString()
        .padStart(3, '0');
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
