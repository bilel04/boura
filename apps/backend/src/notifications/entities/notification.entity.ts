import {
  Column,
  CreateDateColumn,
  Entity,
  PrimaryGeneratedColumn,
} from 'typeorm';
import type { JobType } from '../../jobs/job.types';

export enum NotificationType {
  NEW_ORDER = 'NEW_ORDER',
  LOW_STOCK = 'LOW_STOCK',
  ORDER_CANCELLED = 'ORDER_CANCELLED',
  DRAFT_ORDER_CONFIRMED = 'DRAFT_ORDER_CONFIRMED',
  EMAIL_FAILED = 'EMAIL_FAILED',
}

export interface NewOrderPayload {
  orderId: string;
  orderNumber: string;
  customerName: string;
  totalAmount: number;
  itemCount: number;
  deliveryZone: string | null;
}

export interface OrderCancelledPayload {
  orderId: string;
  orderNumber: string;
  customerName: string;
  totalAmount: number;
}

export interface LowStockPayload {
  productId: string;
  productName: string;
  currentStock: number;
  threshold: number;
}

export interface DraftOrderConfirmedPayload {
  orderId: string;
  orderNumber: string;
  customerName: string;
  totalAmount: number;
}

export interface EmailFailedPayload {
  jobId: string;
  jobType: JobType;
  reference: string;
}

// Union type — s'étend avec chaque nouveau NotificationType
export type NotificationPayload =
  | NewOrderPayload
  | OrderCancelledPayload
  | LowStockPayload
  | DraftOrderConfirmedPayload
  | EmailFailedPayload;

@Entity('notifications')
export class Notification {
  @PrimaryGeneratedColumn('uuid')
  id!: string;

  @Column({ type: 'varchar', length: 50 })
  type!: NotificationType;

  @Column({ type: 'jsonb' })
  payload!: NotificationPayload;

  @Column({ type: 'uuid', array: true, default: '{}', name: 'read_by' })
  readBy?: string[];

  @CreateDateColumn({ name: 'created_at' })
  createdAt!: Date;

  @Column({ type: 'timestamp', nullable: true, name: 'expires_at' })
  expiresAt?: Date;
}
