import { Shop } from '../../common/shop';
import { ApiProperty } from '@nestjs/swagger';

export class RefundDto {
  @ApiProperty({ enum: Shop, enumName: 'Shop' })
  shop!: Shop;

  id!: string;
  orderId!: string;
  amount!: number;
  reason!: string;
  handedTo?: string | null;
  createdBy?: string | null;
  refundedAt!: Date;
  voidedAt?: Date | null;
  voidedBy?: string | null;
  voidReason?: string | null;
}
