import { Column, Entity, PrimaryColumn, UpdateDateColumn } from 'typeorm';

/** Réglage métier modifiable depuis l'admin. Une ligne n'existe que si la valeur a été changée. */
@Entity('settings')
export class Setting {
  @PrimaryColumn({ type: 'varchar', length: 64 })
  key: string;

  // Écrite en texte : un entier pour les réglages métier (revalidé à la lecture),
  // la liste JSON des unités pour « catalog.units »
  @Column({ type: 'varchar', length: 255 })
  value: string;

  @UpdateDateColumn({ name: 'updated_at' })
  updatedAt: Date;
}
