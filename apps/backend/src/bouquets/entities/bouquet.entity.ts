import { Check,
  Entity,
  PrimaryGeneratedColumn,
  Column,
  ManyToOne,
  ManyToMany,
  OneToMany,
  JoinTable,
  JoinColumn,
  CreateDateColumn,
  UpdateDateColumn,
  BeforeInsert,
  BeforeUpdate,
  Index,
} from 'typeorm';
import { Exclude, Expose } from 'class-transformer';
import { Category } from '../../categories/entities/category.entity';
import { BouquetComposition } from './bouquet-composition.entity';
import { slugify } from '../../common/utils/slugify';
import { DEFAULT_SAME_DAY_CUTOFF_HOUR, isBeforeSameDayCutoff } from '../same-day';
import { Color } from '../../colors/entities/color.entity';
import { decimalTransformer } from '../../common/decimal.transformer';

export enum BouquetStatus {
  AVAILABLE = 'available',
  ON_ORDER = 'on_order',
  // Calculé d'après le stock des produits, jamais saisi par l'admin
  OUT_OF_STOCK = 'out_of_stock',
  // Retiré de la vente par l'admin : ni le stock ni le réassort n'y touchent
  RETIRED = 'retired',
}

@Entity('bouquets')
@Check('CHK_bouquets_positive', '"price" >= 0 AND "compare_at_price" >= 0')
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

  @Column({ type: 'decimal', precision: 10, scale: 2, nullable: true, transformer: decimalTransformer })
  price?: number; // Null = calculé automatiquement

  // Prix d'origine, affiché barré. Strictement supérieur à `price`, et seulement
  // quand `price` est saisi (voir assertPromotion dans bouquets.service.ts).
  @Column({
    type: 'decimal',
    precision: 10,
    scale: 2,
    nullable: true,
    name: 'compare_at_price',
    transformer: decimalTransformer,
  })
  compareAtPrice?: number | null;

  // Libellé libre (« Vase offert »). Null = aucun badge.
  @Column({ type: 'varchar', length: 30, nullable: true })
  badge?: string | null;

  // Réglé dans l'admin ; ne suffit pas à lui seul (voir deliverableToday)
  @Column({ default: false, name: 'same_day_delivery' })
  sameDayDelivery!: boolean;

  // Un bouquet peut porter plusieurs couleurs (table `bouquet_colors`). Chargées à la demande.
  @ManyToMany(() => Color, (color) => color.bouquets, {
    onDelete: 'CASCADE',
    onUpdate: 'NO ACTION',
  })
  @JoinTable({
    name: 'bouquet_colors',
    joinColumn: {
      name: 'bouquet_id',
      referencedColumnName: 'id',
      foreignKeyConstraintName: 'FK_bouquet_colors_bouquet',
    },
    inverseJoinColumn: {
      name: 'color_id',
      referencedColumnName: 'id',
      foreignKeyConstraintName: 'FK_bouquet_colors_color',
    },
  })
  colors?: Color[];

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

  /**
   * Livrable le jour même : interrupteur actif, bouquet disponible, heure limite
   * non dépassée. Évalué à chaque lecture, sans cache : aucun bouquet ne reste
   * annoncé après l'heure limite. Même règle que le filtre `deliverableToday`.
   * L'heure limite vient de `sameDayCutoffHour`, que `BouquetsService` renseigne
   * avant de renvoyer les bouquets ; à défaut, l'heure par défaut s'applique.
   */
  @Expose()
  get deliverableToday(): boolean {
    return (
      this.sameDayDelivery === true &&
      this.status === BouquetStatus.AVAILABLE &&
      isBeforeSameDayCutoff(this.sameDayCutoffHour ?? DEFAULT_SAME_DAY_CUTOFF_HOUR)
    );
  }

  // Heure limite du jour réglée dans l'admin, renseignée par BouquetsService (jamais en base)
  @Exclude()
  sameDayCutoffHour?: number;

  // Rempli par les requêtes de liste, qui calculent le prix en SQL sans charger
  // les compositions (voir effective-price.ts)
  @Exclude()
  sqlEffectivePrice?: number;

  /**
   * Prix affiché au client : le prix saisi, sinon la somme des compositions.
   * Absent quand ni le prix SQL ni les compositions ne sont disponibles.
   */
  @Expose()
  get effectivePrice(): number | undefined {
    if (this.sqlEffectivePrice !== undefined) return this.sqlEffectivePrice;
    const hasPrice = this.price !== null && this.price !== undefined;
    if (!hasPrice && this.compositions === undefined) return undefined;
    return this.calculated_price;
  }

  // Prix saisi, sinon somme des compositions, sinon 0. Même règle que
  // effectivePriceSql.
  get calculated_price(): number {
    if (this.price !== null && this.price !== undefined) {
      return this.price;
    }

    if (!this.compositions || this.compositions.length === 0) {
      return 0;
    }

    return this.compositions.reduce((total, comp) => {
      return total + (comp.product?.price ?? 0) * comp.quantity;
    }, 0);
  }
}
