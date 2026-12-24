import { Shop } from '../../common/shop';
import { ApiProperty } from '@nestjs/swagger';

export class DeliveryZoneDto {
  @ApiProperty({ enum: Shop, enumName: 'Shop' })
  shop!: Shop;

  id!: string;
  name!: string;
  price!: number;
  description?: string | null;
  isActive?: boolean;
  createdAt!: Date;
  updatedAt?: Date;
}
