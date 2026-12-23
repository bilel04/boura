import { Column, Entity, PrimaryColumn } from 'typeorm';

/**
 * Une journée fermée, quels que soient ses créneaux : un créneau ajouté ensuite
 * reste fermé, et les capacités particulières reviennent à la réouverture.
 */
@Entity('closed_dates')
export class ClosedDate {
  @PrimaryColumn({ type: 'date' })
  date!: string;

  @Column({ type: 'varchar', length: 200, nullable: true })
  note!: string | null;
}
