import {
  Entity,
  PrimaryGeneratedColumn,
  Column,
  CreateDateColumn,
  UpdateDateColumn,
  BeforeInsert,
} from 'typeorm';
import { slugify } from '../../common/utils/slugify';

/**
 * Couleur proposée pour classer les bouquets (EC8). Gérée depuis l'admin : le nom
 * et le code hexadécimal se modifient, le `slug` reste stable parce qu'il sert de
 * valeur au filtre `colors[]` de GET /bouquets.
 */
@Entity('colors')
export class Color {
  @PrimaryGeneratedColumn('uuid')
  id!: string;

  @Column({ unique: true })
  name!: string;

  @Column({ unique: true })
  slug!: string;

  // `#RRGGBB`, en majuscules
  @Column({ type: 'varchar', length: 7 })
  hex!: string;

  @Column({ default: 0, name: 'display_order' })
  displayOrder!: number;

  @Column({ default: true, name: 'is_active' })
  isActive!: boolean;

  @CreateDateColumn({ name: 'created_at' })
  createdAt!: Date;

  @UpdateDateColumn({ name: 'updated_at' })
  updatedAt?: Date;

  @BeforeInsert()
  generateSlug() {
    if (!this.slug && this.name) {
      this.slug = slugify(this.name);
    }
  }
}
