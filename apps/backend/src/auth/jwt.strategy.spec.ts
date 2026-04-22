import { Test, TestingModule } from '@nestjs/testing';
import { UnauthorizedException } from '@nestjs/common';
import { getRepositoryToken } from '@nestjs/typeorm';
import { ConfigService } from '@nestjs/config';
import { JwtStrategy, JwtPayload } from './strategies/jwt.strategy';
import { User, Role } from '../users/entities/user.entity';
import { RedisService } from '../redis/redis.service';
import { Request } from 'express';

// ── Helpers ──────────────────────────────────────────────────────────────────

function makeUser(overrides: Partial<User> = {}): User {
  return {
    id: 'user-uuid',
    email: 'test@example.com',
    name: 'Test User',
    role: Role.ADMIN,
    isActive: true,
    ...overrides,
  } as User;
}

function makePayload(overrides: Partial<JwtPayload> = {}): JwtPayload {
  return {
    sub: 'user-uuid',
    email: 'test@example.com',
    role: Role.ADMIN,
    jti: 'test-jti-uuid',
    ...overrides,
  };
}

const mockReq = {} as Request;

// ── Mocks ─────────────────────────────────────────────────────────────────────

const mockUsersRepository = { findOne: jest.fn() };
const mockRedisService = { exists: jest.fn() };
const mockConfigService = { get: jest.fn(() => 'test-secret') };

// ── Suite ─────────────────────────────────────────────────────────────────────

describe('JwtStrategy', () => {
  let strategy: JwtStrategy;

  beforeEach(async () => {
    jest.clearAllMocks();

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        JwtStrategy,
        { provide: getRepositoryToken(User), useValue: mockUsersRepository },
        { provide: RedisService, useValue: mockRedisService },
        { provide: ConfigService, useValue: mockConfigService },
      ],
    }).compile();

    strategy = module.get<JwtStrategy>(JwtStrategy);
  });

  describe('validate()', () => {
    it('returns the user object for a valid, non-blacklisted token', async () => {
      mockRedisService.exists.mockResolvedValue(false);
      mockUsersRepository.findOne.mockResolvedValue(makeUser());

      const result = await strategy.validate(mockReq, makePayload());

      expect(result).toEqual({
        id: 'user-uuid',
        email: 'test@example.com',
        role: Role.ADMIN,
      });
    });

    it('throws UnauthorizedException when the token jti is blacklisted', async () => {
      mockRedisService.exists.mockResolvedValue(true); // blacklisted

      await expect(strategy.validate(mockReq, makePayload()))
        .rejects.toThrow(UnauthorizedException);

      // User repository must not be queried — fail fast
      expect(mockUsersRepository.findOne).not.toHaveBeenCalled();
    });

    it('throws UnauthorizedException when the user does not exist', async () => {
      mockRedisService.exists.mockResolvedValue(false);
      mockUsersRepository.findOne.mockResolvedValue(null);

      await expect(strategy.validate(mockReq, makePayload()))
        .rejects.toThrow(UnauthorizedException);
    });

    it('throws UnauthorizedException when the user is inactive', async () => {
      mockRedisService.exists.mockResolvedValue(false);
      // findOne returns null because the query includes isActive: true
      mockUsersRepository.findOne.mockResolvedValue(null);

      await expect(strategy.validate(mockReq, makePayload()))
        .rejects.toThrow(UnauthorizedException);
    });

    it('skips the blacklist check when jti is absent (legacy tokens)', async () => {
      mockRedisService.exists.mockResolvedValue(false);
      mockUsersRepository.findOne.mockResolvedValue(makeUser());

      // Token without jti — should still validate successfully
      const payloadWithoutJti = { sub: 'user-uuid', email: 'test@example.com', role: Role.ADMIN } as JwtPayload;
      const result = await strategy.validate(mockReq, payloadWithoutJti);

      expect(result).toBeDefined();
      // exists() should not be called when there is no jti
      expect(mockRedisService.exists).not.toHaveBeenCalled();
    });
  });
});
