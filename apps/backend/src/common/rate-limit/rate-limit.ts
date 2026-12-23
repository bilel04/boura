import { HttpException, HttpStatus, SetMetadata } from '@nestjs/common';
import type { Response } from 'express';
import type { Limit } from './rate-limiter.service';

const FIFTEEN_MINUTES = 15 * 60;

export const RATE_LIMITS = {
  general: { limit: 300, windowSeconds: 60 },
  refresh: { limit: 60, windowSeconds: FIFTEEN_MINUTES },
  contact: { limit: 5, windowSeconds: FIFTEEN_MINUTES },
  gdpr: { limit: 5, windowSeconds: FIFTEEN_MINUTES },
  order: { limit: 10, windowSeconds: 5 * 60 },
  loginAccount: { limit: 5, windowSeconds: FIFTEEN_MINUTES },
  loginAddress: { limit: 20, windowSeconds: FIFTEEN_MINUTES },
} satisfies Record<string, Limit>;

export type RateLimitName = 'refresh' | 'contact' | 'gdpr' | 'order';

export const RATE_LIMIT_KEY = 'rateLimit';
/** Remplace la limite générale. `false` : la route compte elle-même (connexion). */
export const RateLimit = (name: RateLimitName | false) =>
  SetMetadata(RATE_LIMIT_KEY, name);

export function tooManyRequests(response: Response, retryAfter: number) {
  response.setHeader('Retry-After', String(retryAfter));
  const minutes = Math.ceil(retryAfter / 60);
  return new HttpException(
    `Trop de requêtes. Veuillez réessayer dans ${minutes} minute${minutes > 1 ? 's' : ''}.`,
    HttpStatus.TOO_MANY_REQUESTS,
  );
}
