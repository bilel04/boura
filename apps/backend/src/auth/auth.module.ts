import { Module } from '@nestjs/common';
import { AuthService } from './auth.service';
import { LoginThrottleService } from './login-throttle.service';
import { AuthController } from './auth.controller';
import { UsersModule } from '../users/users.module';
import { SessionsModule } from './sessions.module';

@Module({
  imports: [
    UsersModule, // Import TypeORM User entity
    SessionsModule,
  ],
  controllers: [AuthController],
  providers: [AuthService, LoginThrottleService],
  exports: [SessionsModule],
})
export class AuthModule {}
