import {
  CanActivate,
  ExecutionContext,
  ForbiddenException,
  Injectable,
  UnauthorizedException,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { Reflector } from '@nestjs/core';
import type { Request } from 'express';
import { ALLOW_PENDING_PASSWORD_KEY } from '../decorators/allow-pending-password.decorator';
import { IS_PUBLIC_KEY } from '../decorators/public.decorator';
import { originAllowed, readSessionToken } from '../session-cookie';
import { SessionsService } from '../sessions.service';

const READS = ['GET', 'HEAD', 'OPTIONS'];

export type AuthenticatedRequest = Request & {
  user?: { id: string; email: string; role: string };
  sessionId?: string;
};

/** Une route non publique exige la session du cookie, présentée depuis l'admin. */
@Injectable()
export class SessionGuard implements CanActivate {
  constructor(
    private readonly reflector: Reflector,
    private readonly sessions: SessionsService,
    private readonly config: ConfigService,
  ) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    // Vérifier si route est publique
    const isPublic = this.reflector.getAllAndOverride<boolean>(IS_PUBLIC_KEY, [
      context.getHandler(),
      context.getClass(),
    ]);

    if (isPublic) {
      return true;
    }

    const request = context.switchToHttp().getRequest<AuthenticatedRequest>();
    const token = readSessionToken(request.headers.cookie);
    if (!token) throw new UnauthorizedException('Session absente');

    const writes = !READS.includes(request.method);
    if (!originAllowed(request.headers.origin, writes, this.config.get('FRONTEND_ADMIN_URL'))) {
      throw new ForbiddenException('Origine refusée');
    }
    const session = await this.sessions.resolve(token);
    if (!session) throw new UnauthorizedException('Session expirée');

    if (session.user.mustChangePassword) {
      const allowed = this.reflector.getAllAndOverride<boolean>(ALLOW_PENDING_PASSWORD_KEY, [
        context.getHandler(),
        context.getClass(),
      ]);
      if (!allowed) throw new ForbiddenException('Changez votre mot de passe avant de continuer');
    }

    request.user = session.user;
    request.sessionId = session.id;
    return true;
  }
}
