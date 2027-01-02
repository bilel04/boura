import { Check, Column, Entity, JoinColumn, ManyToOne, PrimaryColumn } from 'typeorm';
import { DeliverySlot } from './delivery-slot.entity';

/** Une date d'un créneau : son exception, et le verrou pris avant de compter les places. */
@Entity('slot_days')
@Check('CHK_slot_days_positive', '"capacity" >= 0')
export class SlotDay {
  @PrimaryColumn({ name: 'slot_id', type: 'uuid' })
  slotId!: string;

  @PrimaryColumn({ type: 'date' })
  date!: string;

  /** `null` : la capacité de la semaine type ; 0 : fermé. */
  @Column({ type: 'integer', nullable: true })
  capacity!: number | null;

  @Column({ type: 'varchar', length: 200, nullable: true })
  note!: string | null;

  @ManyToOne(() => DeliverySlot, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'slot_id' })
  slot?: DeliverySlot;
}
