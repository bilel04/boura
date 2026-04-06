import { Injectable, Logger, Inject } from '@nestjs/common';
import { Redis } from '@upstash/redis';

@Injectable()
export class RedisService {
  private readonly logger = new Logger(RedisService.name);
  private isEnabled: boolean;

  constructor(
    @Inject('REDIS_CLIENT')
    private readonly redisClient: Redis | null,
  ) {
    this.isEnabled = this.redisClient !== null;

    if (!this.isEnabled) {
      this.logger.warn(
        '⚠️ Redis is not configured. Cache will be disabled. Set UPSTASH_REDIS_REST_URL and UPSTASH_REDIS_REST_TOKEN to enable caching.',
      );
    } else {
      this.logger.log('✅ Redis service initialized');
    }
  }

  /**
   * Get value from cache
   */
  async get<T>(key: string): Promise<T | null> {
    if (!this.isEnabled || !this.redisClient) return null;

    try {
      const value = await this.redisClient.get<T>(key);
      if (value === null || value === undefined) return null;
      this.logger.debug(`Cache HIT: ${key}`);

      return value;
    } catch (error) {
      this.logger.error(`Redis GET error for key "${key}":`, error);
      return null;
    }
  }

  /**
   * Set value in cache
   */
  async set(key: string, value: any, ttl?: number): Promise<void> {
    if (!this.isEnabled || !this.redisClient) return;

    try {
      if (ttl) {
        await this.redisClient.setex(key, ttl, value);
        this.logger.debug(`Cache SET: ${key} (TTL: ${ttl}s)`);
      } else {
        await this.redisClient.set(key, value);
        this.logger.debug(`Cache SET: ${key} (no TTL)`);
      }
    } catch (error) {
      this.logger.error(`Redis SET error for key "${key}":`, error);
    }
  }

  /**
   * Delete value from cache
   */
  async del(key: string): Promise<void> {
    if (!this.isEnabled || !this.redisClient) return;

    try {
      await this.redisClient.del(key);
      this.logger.debug(`Cache DEL: ${key}`);
    } catch (error) {
      this.logger.error(`Redis DEL error for key "${key}":`, error);
    }
  }

  /**
   * Delete multiple keys matching a pattern
   * Note: Upstash REST API doesn't support SCAN, so we need to track keys manually
   */
  async delPattern(pattern: string): Promise<void> {
    if (!this.isEnabled || !this.redisClient) return;

    this.logger.warn(
      `Pattern deletion not supported in Upstash REST API. Please use specific keys instead of pattern: ${pattern}`,
    );
  }

  /**
   * Check if key exists
   */
  async exists(key: string): Promise<boolean> {
    if (!this.isEnabled || !this.redisClient) return false;

    try {
      const result = await this.redisClient.exists(key);
      return result === 1;
    } catch (error) {
      this.logger.error(`Redis EXISTS error for key "${key}":`, error);
      return false;
    }
  }

  /**
   * Increment counter
   */
  async incr(key: string): Promise<number> {
    if (!this.isEnabled || !this.redisClient) return 0;

    try {
      return await this.redisClient.incr(key);
    } catch (error) {
      this.logger.error(`Redis INCR error for key "${key}":`, error);
      return 0;
    }
  }

  /**
   * Get multiple keys at once
   */
  async mget<T>(...keys: string[]): Promise<(T | null)[]> {
    if (!this.isEnabled || !this.redisClient) {
      return keys.map(() => null);
    }

    try {
      const values = await this.redisClient.mget<T[]>(...keys);
      return values.map((v) => (v !== null && v !== undefined ? v : null));
    } catch (error) {
      this.logger.error(`Redis MGET error:`, error);
      return keys.map(() => null);
    }
  }

  /**
   * Check if Redis is enabled
   */
  isRedisEnabled(): boolean {
    return this.isEnabled;
  }
}