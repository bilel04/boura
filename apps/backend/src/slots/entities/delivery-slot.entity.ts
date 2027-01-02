import { Shop } from '../../common/shop';
import { Check, Column, Entity, Index, PrimaryGeneratedColumn } from 'typeorm';

/** La semaine type : par boutique, des créneaux par jour de semaine. */
@Entity('delivery_slots')
@Check('CHK_delivery_slots_positive', '"capacity" >= 0')
@Index('UQ_delivery_slots_active_hours', ['shop', 'weekday', 'startTime', 'endTime'], { unique: true, where: '"is_active"' })
export class DeliverySlot {
  @PrimaryGeneratedColumn('uuid')
  id!: string;

  @Column({ type: 'varchar', length: 20, default: Shop.MIDOUN })
  shop!: Shop;

  /** 0 = dimanche, comme `Date.getDay`. */
  @Column({ type: 'smallint' })
  weekday!: number;

  @Column({ name: 'start_time', type: 'time' })
  startTime!: string;

  @Column({ name: 'end_time', type: 'time' })
  endTime!: string;

  /** Nombre de bouquets préparés sur le créneau, livrés ou retirés. */
  @Column({ type: 'integer' })
  capacity!: number;

  @Column({ name: 'allows_delivery', type: 'boolean', default: true })
  allowsDelivery!: boolean;

  @Column({ name: 'allows_pickup', type: 'boolean', default: true })
  allowsPickup!: boolean;

  @Column({ name: 'is_active', type: 'boolean', default: true })
  isActive!: boolean;
}
