import { Injectable } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import type { Request, Response } from 'express';
import { clientAddress } from '../common/rate-limit/client-address';
import { RATE_LIMITS, tooManyRequests } from '../common/rate-limit/rate-limit';
import { RateLimiterService } from '../common/rate-limit/rate-limiter.service';

/**
 * Limite les mots de passe faux. La tentative est comptée avant la vérification,
 * pour que des essais simultanés ne passent pas, puis rendue si elle réussit.
 */
@Injectable()
export class LoginThrottleService {
  constructor(
    private readonly limiter: RateLimiterService,
    private readonly config: ConfigService,
  ) {}

  /** Rend la fonction à appeler quand la connexion n'est pas un échec. */
  reserve(request: Request, response: Response, email: string): () => void {
    const { address, internal } = clientAddress(
      request,
      this.config.get<string>('INTERNAL_API_SECRET'),
    );
    const account = `login:${email.trim().toLowerCase()}:${address}`;
    const taken: string[] = [];
    const take = (key: string, limit: (typeof RATE_LIMITS)['general']) => {
      const retryAfter = this.limiter.consume(key, limit);
      if (retryAfter) {
        taken.forEach((used) => this.limiter.refund(used));
        throw tooManyRequests(response, retryAfter);
      }
      taken.push(key);
    };

    take(account, RATE_LIMITS.loginAccount);
    // Sans adresse réelle, ce compteur bloquerait toute la boutique d'un coup
    if (!internal) take(`login:${address}`, RATE_LIMITS.loginAddress);
    return () => taken.forEach((used) => this.limiter.refund(used));
  }
}
