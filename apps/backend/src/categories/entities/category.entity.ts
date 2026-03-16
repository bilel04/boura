import {
  Entity,
  PrimaryGeneratedColumn,
  Column,
  CreateDateColumn,
  UpdateDateColumn,
  BeforeInsert,
  BeforeUpdate,
} from 'typeorm';

@Entity('categories')
export class Category {
  @PrimaryGeneratedColumn('uuid')
  id!: string;

  @Column()
  name!: string;

  @Column({ unique: true })
  slug?: string;

  @Column({ type: 'text', nullable: true })
  description?: string;

  @Column({ nullable: true, name: 'image_url' })
  imageUrl?: string;

  @Column({ default: 0, name: 'display_order' })
  displayOrder!: number;

  @Column({ default: true, name: 'is_active' })
  isActive!: boolean;

  @CreateDateColumn({ name: 'created_at' })
  createdAt!: Date;

  @UpdateDateColumn({ name: 'updated_at' })
  updatedAt?: Date;

  // Hook: Générer slug automatiquement depuis name si non fourni
  @BeforeInsert()
  @BeforeUpdate()
  generateSlug() {
    if (!this.slug && this.name) {
      this.slug = this.slugify(this.name);
    }
  }

  // Helper: Convertir string en slug
  private slugify(text: string): string {
    return text
      .toString()
      .toLowerCase()
      .trim()
      .replace(/\s+/g, '-') // Remplacer espaces par -
      .replace(/[^\w\-]+/g, '') // Supprimer caractères non-alphanumériques
      .replace(/\-\-+/g, '-') // Remplacer -- par -
      .replace(/^-+/, '') // Trim - au début
      .replace(/-+$/, ''); // Trim - à la fin
  }
}
