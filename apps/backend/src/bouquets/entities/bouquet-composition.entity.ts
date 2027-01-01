import { Check, Index,
  Entity,
  PrimaryGeneratedColumn,
  Column,
  ManyToOne,
  JoinColumn,
  Unique,
} from 'typeorm';
import { Bouquet } from './bouquet.entity';
import { Product } from '../../products/entities/product.entity';

@Entity('bouquet_compositions')
@Check('CHK_bouquet_compositions_positive', '"quantity" > 0')
@Index('IDX_bouquet_compositions_product_id', ['productId'])
@Unique(['bouquetId', 'productId']) // Un produit ne peut être qu'une fois dans un bouquet
export class BouquetComposition {
  @PrimaryGeneratedColumn('uuid')
  id!: string;

  @ManyToOne(() => Bouquet, (bouquet) => bouquet.compositions, {
    onDelete: 'CASCADE',
  })
  @JoinColumn({ name: 'bouquet_id' })
  bouquet!: Bouquet;

  @Column({ name: 'bouquet_id' })
  bouquetId!: string;

  @ManyToOne(() => Product, { eager: true })
  @JoinColumn({ name: 'product_id' })
  product!: Product;

  @Column({ name: 'product_id' })
  productId!: string;

  @Column({ type: 'int' })
  quantity!: number;
}
