import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { EmailsPublicController } from './email.controller';
import { EmailEntity } from './entities/email.entity';
import { JobsModule } from '../jobs/jobs.module';
import { ContactService } from './contact.service';
import { EmailService } from './email.service';

@Module({
  imports: [TypeOrmModule.forFeature([EmailEntity]), JobsModule],
  controllers: [EmailsPublicController],
  providers: [EmailService, ContactService],
  exports: [EmailService],
})
export class EmailsModule {}
