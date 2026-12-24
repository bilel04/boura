import { ApiExtraModels, ApiProperty, getSchemaPath } from '@nestjs/swagger';
import { JobType } from '../../jobs/job.types';
import { NotificationType } from '../entities/notification.entity';

export class NewOrderPayloadDto {
  orderId!: string;
  orderNumber!: string;
  customerName!: string;
  totalAmount!: number;
  itemCount!: number;
  deliveryZone!: string | null;
}

export class OrderCancelledPayloadDto {
  orderId!: string;
  orderNumber!: string;
  customerName!: string;
  totalAmount!: number;
}

export class LowStockPayloadDto {
  productId!: string;
  productName!: string;
  currentStock!: number;
  threshold!: number;
}

export class DraftOrderConfirmedPayloadDto {
  orderId!: string;
  orderNumber!: string;
  customerName!: string;
  totalAmount!: number;
}

export class EmailFailedPayloadDto {
  jobId!: string;

  @ApiProperty({ enum: JobType, enumName: 'JobType' })
  jobType!: JobType;

  reference!: string;
}

export class DeliveryAlertPayloadDto {
  orderId!: string;
  orderNumber!: string;
  customerName!: string;
  totalAmount!: number;
  courierName!: string;
  detail!: string;
}

const PAYLOADS = [
  NewOrderPayloadDto,
  OrderCancelledPayloadDto,
  LowStockPayloadDto,
  DraftOrderConfirmedPayloadDto,
  EmailFailedPayloadDto,
  DeliveryAlertPayloadDto,
];

@ApiExtraModels(...PAYLOADS)
class NotificationBaseDto {
  id!: string;

  @ApiProperty({ enum: NotificationType, enumName: 'NotificationType' })
  type!: NotificationType;

  @ApiProperty({ anyOf: PAYLOADS.map((payload) => ({ $ref: getSchemaPath(payload) })) })
  payload!:
    | NewOrderPayloadDto
    | OrderCancelledPayloadDto
    | LowStockPayloadDto
    | DraftOrderConfirmedPayloadDto
    | EmailFailedPayloadDto
    | DeliveryAlertPayloadDto;

  createdAt!: Date;
  expiresAt?: Date | null;
}

export class NotificationDto extends NotificationBaseDto {
  readBy?: string[];
}

export class InboxNotificationDto extends NotificationBaseDto {
  isRead!: boolean;
}
