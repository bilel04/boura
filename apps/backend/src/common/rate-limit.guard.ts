import { Injectable, CanActivate, ExecutionContext, HttpException, HttpStatus } from '@nestjs/common';
import { RedisService } from 'src/redis/redis.service';

// Auth endpoints: 5 attempts per 15 minutes per IP (brute-force protection)
// GDPR export: 5 per 15 minutes per IP (sends e-mails, returns personal data)
// Public write endpoints (orders, contact): 10 per 5 minutes per IP
// General API: 100 per minute per IP
const TIERS: { pattern: RegExp; limit: number; window: number }[] = [
  { pattern: /^\/api\/auth\/(login|refresh)/, limit: 5,   window: 900  },
  { pattern: /^\/api\/gdpr/,                  limit: 5,   window: 900  },
  { pattern: /^\/api\/(orders|email)/,        limit: 10,  window: 300  },
  { pattern: /.*/,                             limit: 100, window: 60   },
];

@Injectable()
export class RateLimitGuard implements CanActivate {
  constructor(private readonly redisService: RedisService) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const request = context.switchToHttp().getRequest();
    const ip = request.ip || request.connection.remoteAddress;
    const path: string = request.path ?? '';

    const tier = TIERS.find((t) => t.pattern.test(path))!;
    const key = `rate_limit:${tier.window}:${path.split('/')[2] ?? 'api'}:${ip}`;

    const current = (await this.redisService.get<number>(key)) ?? 0;

    if (current >= tier.limit) {
      const retryAfter = tier.window < 120 ? `${tier.window} secondes` : `${Math.ceil(tier.window / 60)} minutes`;
      throw new HttpException(
        `Trop de requêtes. Veuillez réessayer dans ${retryAfter}.`,
        HttpStatus.TOO_MANY_REQUESTS,
      );
    }

    await this.redisService.set(key, current + 1, tier.window);

    return true;
  }
}
