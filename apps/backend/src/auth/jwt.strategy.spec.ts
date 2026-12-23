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
    tokenVersion: 0,
    ...overrides,
  } as User;
}

function makePayload(overrides: Partial<JwtPayload> = {}): JwtPayload {
  return {
    sub: 'user-uuid',
    email: 'test@example.com',
    role: Role.ADMIN,
    typ: 'access',
    ver: 0,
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

    it('refuses a refresh token used as an access token', async () => {
      await expect(strategy.validate(mockReq, makePayload({ typ: 'refresh' })))
        .rejects.toThrow(UnauthorizedException);
      await expect(strategy.validate(mockReq, makePayload({ typ: undefined })))
        .rejects.toThrow(UnauthorizedException);
    });

    it('refuses a token issued before the version was incremented', async () => {
      mockRedisService.exists.mockResolvedValue(false);
      mockUsersRepository.findOne.mockResolvedValue(makeUser({ tokenVersion: 1 }));

      await expect(strategy.validate(mockReq, makePayload()))
        .rejects.toThrow(UnauthorizedException);
    });

    it('takes the role and e-mail from the database, not from the token', async () => {
      mockRedisService.exists.mockResolvedValue(false);
      mockUsersRepository.findOne.mockResolvedValue(
        makeUser({ role: Role.FLEURISTE, email: 'new@example.com' }),
      );

      await expect(strategy.validate(mockReq, makePayload())).resolves.toEqual({
        id: 'user-uuid',
        email: 'new@example.com',
        role: Role.FLEURISTE,
      });
    });

    it('skips the blacklist check when jti is absent (legacy tokens)', async () => {
      mockRedisService.exists.mockResolvedValue(false);
      mockUsersRepository.findOne.mockResolvedValue(makeUser());

      // Token without jti — should still validate successfully
      const payloadWithoutJti = makePayload({ jti: undefined });
      const result = await strategy.validate(mockReq, payloadWithoutJti);

      expect(result).toBeDefined();
      // exists() should not be called when there is no jti
      expect(mockRedisService.exists).not.toHaveBeenCalled();
    });
  });
});
