export class DeliveryZoneDto {
  id!: string;
  name!: string;
  price!: number;
  description?: string | null;
  isActive?: boolean;
  createdAt!: Date;
  updatedAt?: Date;
}
