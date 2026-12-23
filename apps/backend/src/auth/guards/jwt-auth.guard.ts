import {
  ExecutionContext,
  ForbiddenException,
  Injectable,
  UnauthorizedException,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { AuthGuard } from '@nestjs/passport';
import { Reflector } from '@nestjs/core';
import type { Request } from 'express';
import { IS_PUBLIC_KEY } from '../decorators/public.decorator';
import { originAllowed, readSessionToken } from '../session-cookie';
import { SessionsService } from '../sessions.service';

const READS = ['GET', 'HEAD', 'OPTIONS'];

export type AuthenticatedRequest = Request & {
  user?: { id: string; email: string; role: string };
  sessionId?: string;
};

/** Accepte la session du cookie ou, le temps de la bascule, l'ancien jeton. */
@Injectable()
export class JwtAuthGuard extends AuthGuard('jwt') {
  constructor(
    private readonly reflector: Reflector,
    private readonly sessions: SessionsService,
    private readonly config: ConfigService,
  ) {
    super();
  }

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
    if (!token) {
      return super.canActivate(context) as Promise<boolean>;
    }

    const writes = !READS.includes(request.method);
    if (!originAllowed(request.headers.origin, writes, this.config.get('FRONTEND_ADMIN_URL'))) {
      throw new ForbiddenException('Origine refusée');
    }
    const session = await this.sessions.resolve(token);
    if (!session) throw new UnauthorizedException('Session expirée');

    request.user = session.user;
    request.sessionId = session.id;
    return true;
  }
}
