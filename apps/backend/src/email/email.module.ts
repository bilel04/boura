import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { EmailsPublicController } from './email.controller';
import { EmailEntity } from './entities/email.entity';
import { JobsModule } from '../jobs/jobs.module';
import { ContactService } from './contact.service';
import { EmailSenderModule } from './email-sender.module';
import { ShopInfoModule } from '../shop-info/shop-info.module';

@Module({
  imports: [TypeOrmModule.forFeature([EmailEntity]), JobsModule, EmailSenderModule, ShopInfoModule],
  controllers: [EmailsPublicController],
  providers: [ContactService],
  exports: [EmailSenderModule],
})
export class EmailsModule {}
