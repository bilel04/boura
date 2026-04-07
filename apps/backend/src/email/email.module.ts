import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { EmailsPublicController } from './email.controller';
import { EmailEntity } from './entities/email.entity';
import { EmailService } from './email.service';

@Module({
  imports: [TypeOrmModule.forFeature([EmailEntity])],
  controllers: [EmailsPublicController],
  providers: [EmailService],
  exports: [TypeOrmModule, EmailService],
})
export class EmailsModule {}
