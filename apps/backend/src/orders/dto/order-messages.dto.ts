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

/** La personne qui reçoit un cadeau, et le seul message qu'on lui prépare. */
export class OrderRecipientMessageDto {
  name!: string;
  phone!: string;
  text!: string;
}

/** Les messages prêts pour un client à joindre par WhatsApp. */
export class OrderMessagesDto {
  phone!: string;
  customerName!: string;
  messages!: OrderMessageTextDto[];
  @ApiProperty({ type: OrderRecipientMessageDto, nullable: true })
  recipient!: OrderRecipientMessageDto | null;
}
