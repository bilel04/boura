import { Shop } from '../../common/shop';
import { Check,
  Entity,
  PrimaryGeneratedColumn,
  Column,
  CreateDateColumn,
  UpdateDateColumn,
} from 'typeorm';
import { ApiProperty } from '@nestjs/swagger';
import { decimalTransformer } from '../../common/decimal.transformer';

@Entity('delivery_zones')
@Check('CHK_delivery_zones_positive', '"price" >= 0')
export class DeliveryZone {
  @ApiProperty({
    description: 'ID unique de la zone de livraison',
    example: '123e4567-e89b-12d3-a456-426614174000',
  })
  @PrimaryGeneratedColumn('uuid')
  id!: string;

  @ApiProperty({
    description: 'Nom de la zone de livraison',
    example: 'Houmet souk',
  })
  @Column({ type: 'varchar', length: 100, unique: true })
  name!: string;

  @ApiProperty({
    description: 'Prix de livraison pour cette zone (en TND)',
    example: 10.00,
  })
  @Column({ type: 'decimal', precision: 10, scale: 2, transformer: decimalTransformer })
  price!: number;

  @ApiProperty({
    description: 'Description de la zone',
    example: 'Centre ville principal de Djerba',
    required: false,
  })
  @Column({ type: 'varchar', length: 255, nullable: true })
  description?: string;

  /** La boutique qui prépare les livraisons de cette zone. */
  @Column({ type: 'varchar', length: 20, default: Shop.MIDOUN })
  shop!: Shop;

  @ApiProperty({
    description: 'Zone active ou non',
    example: true,
  })
  @Column({ type: 'boolean', default: true, name: 'is_active' })
  isActive?: boolean;

  @ApiProperty({
    description: 'Date de création',
  })
  @CreateDateColumn({ name: 'created_at' })
  createdAt!: Date;

  @ApiProperty({
    description: 'Date de dernière mise à jour',
  })
  @UpdateDateColumn({ name: 'updated_at' })
  updatedAt?: Date;
}