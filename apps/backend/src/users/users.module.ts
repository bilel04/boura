import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { User } from './entities/user.entity';
import { UsersService } from './users.service';
import { UsersController } from './users.controller';
import { SessionsModule } from '../auth/sessions.module';
import { EmailSenderModule } from '../email/email-sender.module';

@Module({
  imports: [TypeOrmModule.forFeature([User]), SessionsModule, EmailSenderModule],
  controllers: [UsersController],
  providers: [UsersService],
  exports: [TypeOrmModule, UsersService], // Export service pour Auth
})
export class UsersModule {}
