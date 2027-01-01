import { Check, Column, Entity, Index, PrimaryGeneratedColumn, Unique } from 'typeorm';
import { decimalTransformer } from '../../common/decimal.transformer';
import { Shop } from '../../common/shop';

const money = { type: 'decimal', precision: 10, scale: 2, transformer: decimalTransformer } as const;

/** Un livreur remet à une boutique tout ce qu'il détient. Définitive. */
@Entity('cash_handovers')
@Check('CHK_cash_handovers_positive', '"expected_amount" >= 0 AND "counted_amount" >= 0')
@Index('IDX_cash_handovers_received_at', ['receivedAt'])
@Unique('UQ_cash_handovers_request_id', ['requestId'])
export class CashHandover {
  @PrimaryGeneratedColumn('uuid')
  id!: string;

  @Column({ type: 'uuid', name: 'courier_id' })
  courierId!: string;

  /** La caisse où l'argent entre. */
  @Column({ type: 'varchar', length: 20 })
  shop!: Shop;

  @Column({ ...money, name: 'expected_amount' })
  expectedAmount!: number;

  @Column({ ...money, name: 'counted_amount' })
  countedAmount!: number;

  /** Obligatoire quand le compte ne tombe pas juste. */
  @Column({ type: 'varchar', length: 300, nullable: true })
  note?: string | null;

  @Column({ type: 'uuid', name: 'received_by' })
  receivedBy!: string;

  @Column({ type: 'uuid', name: 'request_id' })
  requestId!: string;

  @Column({ type: 'timestamp', name: 'received_at', default: () => 'CURRENT_TIMESTAMP' })
  receivedAt!: Date;
}
