import { Redis } from '@upstash/redis';
import { ConfigService } from '@nestjs/config';
import { Logger } from '@nestjs/common';
import { RedisService } from './redis.service';

export const createRedisClient = (configService: ConfigService) => {
  const url = configService.get<string>('UPSTASH_REDIS_REST_URL');
  const token = configService.get<string>('UPSTASH_REDIS_REST_TOKEN');
  const logger = new Logger(RedisService.name);

  if (!url || !token) {
    logger.warn('❌ Redis configuration missing!');
    throw new Error('Redis credentials are not configured');
  }

  logger.log('✅ Redis configuration loaded');

  const client = new Redis({
    url,
    token,
    // Le cache est facultatif : sans retry, une panne Redis échoue tout de suite
    // au lieu de retarder chaque requête de plusieurs secondes.
    retry: false,
  });

  client
    .ping()
    .then(() => logger.log('✅ Redis connected successfully'))
    .catch((err) =>
      console.error('❌ Redis connection failed:', err.message),
    );

  return client;
};