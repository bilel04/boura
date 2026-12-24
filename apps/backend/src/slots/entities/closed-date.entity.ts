import { Shop } from '../../common/shop';
import { Column, Entity, PrimaryColumn } from 'typeorm';

/**
 * Une journée fermée pour une boutique, quels que soient ses créneaux : un créneau ajouté ensuite
 * reste fermé, et les capacités particulières reviennent à la réouverture.
 */
@Entity('closed_dates')
export class ClosedDate {
  @PrimaryColumn({ type: 'date', primaryKeyConstraintName: 'PK_closed_dates' })
  date!: string;

  @PrimaryColumn({ type: 'varchar', length: 20, default: Shop.MIDOUN, primaryKeyConstraintName: 'PK_closed_dates' })
  shop!: Shop;

  @Column({ type: 'varchar', length: 200, nullable: true })
  note!: string | null;
}
