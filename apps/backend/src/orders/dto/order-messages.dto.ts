import { ApiProperty } from '@nestjs/swagger';

export class OrderMessageTextDto {
  @ApiProperty({ enum: ['RECEIVED', 'REMINDER', 'CONFIRMED', 'OUT', 'DELIVERED', 'CANCELLED', 'REFUNDED', 'MOVED'] })
  kind!: string;

  label!: string;
  /** Vide quand le message est bloqué. */
  text!: string;
  /** Pourquoi le message ne peut pas partir. */
  blocked!: string | null;
}

/** Les messages prêts pour un client à joindre par WhatsApp. */
export class OrderMessagesDto {
  phone!: string;
  customerName!: string;
  messages!: OrderMessageTextDto[];
}
