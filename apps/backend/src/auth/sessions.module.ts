import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { Session } from './entities/session.entity';
import { SessionsService } from './sessions.service';
import { ReauthService } from './reauth.service';
import { User } from '../users/entities/user.entity';

/** À part de l'authentification : les comptes aussi ferment des sessions. */
@Module({
  imports: [TypeOrmModule.forFeature([Session, User])],
  providers: [SessionsService, ReauthService],
  exports: [SessionsService, ReauthService],
})
export class SessionsModule {}
