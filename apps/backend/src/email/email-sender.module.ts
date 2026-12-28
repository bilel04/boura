import { Module } from '@nestjs/common';
import { EmailService } from './email.service';

/** À part du module E-mails, qui dépend des comptes par la file et les alertes : les comptes aussi écrivent. */
@Module({
  providers: [EmailService],
  exports: [EmailService],
})
export class EmailSenderModule {}
