import { Injectable, CanActivate, ExecutionContext, HttpException, HttpStatus } from '@nestjs/common';
import { RedisService } from 'src/redis/redis.service';

@Injectable()
export class RateLimitGuard implements CanActivate {
  constructor(private redisService: RedisService) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const request = context.switchToHttp().getRequest();
    const ip = request.ip || request.connection.remoteAddress;

    const key = `rate_limit:${ip}`;
    const limit = 20; // 20 requêtes
    const window = 60; // par minute

    const current = await this.redisService.get<number>(key) || 0;

    if (current >= limit) {
      throw new HttpException(
        'Trop de requêtes. Veuillez réessayer dans 1 minute.',
        HttpStatus.TOO_MANY_REQUESTS
      );
    }

    await this.redisService.set(key, current + 1, window);

    return true;
  }
}