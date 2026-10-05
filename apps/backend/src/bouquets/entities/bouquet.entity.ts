import {
  Entity,
  PrimaryGeneratedColumn,
  Column,
  ManyToOne,
  OneToMany,
  JoinColumn,
  CreateDateColumn,
  UpdateDateColumn,
  BeforeInsert,
  BeforeUpdate,
  Index,
} from 'typeorm';
import { Expose } from 'class-transformer';
import { Category } from '../../categories/entities/category.entity';
import { BouquetComposition } from './bouquet-composition.entity';
import { slugify } from '../../common/utils/slugify';

export enum BouquetStatus {
  AVAILABLE = 'available',
  ON_ORDER = 'on_order',
  OUT_OF_STOCK = 'out_of_stock',
}

@Entity('bouquets')
export class Bouquet {
  @PrimaryGeneratedColumn('uuid')
  id!: string;

  @ManyToOne(() => Category)
  @JoinColumn({ name: 'category_id' })
  category!: Category;

  @Index('IDX_bouquets_category_id')
  @Column({ name: 'category_id' })
  categoryId!: string;

  @Column()
  name!: string;

  @Column({ unique: true, nullable: true })
  slug?: string;

  @Column({ type: 'text' })
  description!: string;

  @Column({ type: 'decimal', precision: 10, scale: 2, nullable: true })
  price?: number; // Null = calculé automatiquement

  @Column({ default: false, name: 'is_featured' })
  isFeatured!: boolean;

  @Index('IDX_bouquets_status')
  @Column({
    type: 'enum',
    enum: BouquetStatus,
    default: BouquetStatus.AVAILABLE,
    name: 'status',
  })
  status!: BouquetStatus;

  @OneToMany(() => BouquetComposition, (composition) => composition.bouquet, {
    cascade: true,
  })
  compositions!: BouquetComposition[];

  @Column('jsonb', { nullable: true, default: {} })
  images?: {
    main?: string;
    gallery?: string[];
    thumbnail?: string;
  };

  @CreateDateColumn({ name: 'created_at' })
  createdAt!: Date;

  @UpdateDateColumn({ name: 'updated_at' })
  updatedAt?: Date;


  @BeforeInsert()
  @BeforeUpdate()
  generateSlug() {
    if (!this.slug && this.name) {
      this.slug = slugify(this.name);
    }
  }

  @Expose()
  get isAvailable(): boolean {
    return this.status === BouquetStatus.AVAILABLE;
  }

  // Helper: Prix calculé ou manuel
  get calculated_price(): number {
    if (this.price !== null && this.price !== undefined) {
      return this.price;
    }

    // Calculer depuis compositions
    if (!this.compositions || this.compositions.length === 0) {
      return 0;
    }

    return this.compositions.reduce((total, comp) => {
      return total + (comp.product?.price || 0) * comp.quantity;
    }, 0);
  }
}
