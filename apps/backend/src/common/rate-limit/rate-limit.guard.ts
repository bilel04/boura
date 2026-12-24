import { CanActivate, ExecutionContext, Injectable } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { Reflector } from '@nestjs/core';
import type { Request, Response } from 'express';
import { clientAddress } from './client-address';
import {
  RATE_LIMIT_KEY,
  RATE_LIMITS,
  RateLimitName,
  tooManyRequests,
} from './rate-limit';
import { RateLimiterService } from './rate-limiter.service';

@Injectable()
export class RateLimitGuard implements CanActivate {
  constructor(
    private readonly reflector: Reflector,
    private readonly limiter: RateLimiterService,
    private readonly config: ConfigService,
  ) {}

  canActivate(context: ExecutionContext): boolean {
    if (context.getType() !== 'http') return true;
    // Lu sur la route et non sur l'URL : la casse ou un « / » final n'y changent rien
    const name = this.reflector.getAllAndOverride<
      RateLimitName | false | undefined
    >(RATE_LIMIT_KEY, [context.getHandler(), context.getClass()]);
    if (name === false) return true;

    const http = context.switchToHttp();
    const { address, internal } = clientAddress(
      http.getRequest<Request>(),
      this.config.get<string>('INTERNAL_API_SECRET'),
    );
    // Toutes les pages rendues par le serveur partent d'une même adresse
    if (!name && internal) return true;

    const policy = name ?? 'general';
    const retryAfter = this.limiter.consume(
      `${policy}:${address}`,
      RATE_LIMITS[policy],
    );
    if (retryAfter) {
      throw tooManyRequests(http.getResponse<Response>(), retryAfter);
    }
    return true;
  }
}
