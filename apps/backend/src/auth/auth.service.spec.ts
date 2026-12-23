import { Test, TestingModule } from '@nestjs/testing';
import { BadRequestException, UnauthorizedException } from '@nestjs/common';
import { getRepositoryToken } from '@nestjs/typeorm';
import { JwtService } from '@nestjs/jwt';
import { ConfigService } from '@nestjs/config';
import * as bcrypt from 'bcryptjs';

jest.mock('bcryptjs', () => ({ compare: jest.fn() }));

import { AuthService } from './auth.service';
import { RedisService } from '../redis/redis.service';
import { SessionsService } from './sessions.service';
import { Role, User } from '../users/entities/user.entity';

// ── Helpers ──────────────────────────────────────────────────────────────────

function makeUser(overrides: Partial<User> = {}): User {
  return {
    id: 'user-uuid',
    email: 'test@example.com',
    name: 'Test User',
    role: Role.ADMIN,
    passwordHash: '$2b$10$hashedpassword',
    isActive: true,
    tokenVersion: 0,
    lastLoginAt: new Date(),
    createdAt: new Date(),
    updatedAt: new Date(),
    ...overrides,
  } as User;
}

const ACCESS_JTI = 'access-jti-uuid';
const REFRESH_JTI = 'refresh-jti-uuid';
const FUTURE_EXP = Math.floor(Date.now() / 1000) + 3600; // 1 hour from now
const PAST_EXP = Math.floor(Date.now() / 1000) - 10;    // already expired

// ── Mocks ────────────────────────────────────────────────────────────────────

const mockUsersRepository = {
  findOne: jest.fn(),
  update: jest.fn(),
};

const mockJwtService = {
  sign: jest.fn(),
  verify: jest.fn(),
  decode: jest.fn(),
};

const mockConfigService = {
  get: jest.fn((key: string) => {
    const cfg: Record<string, string> = {
      JWT_SECRET: 'test-secret',
      JWT_EXPIRATION: '15m',
      REFRESH_TOKEN_SECRET: 'refresh-secret',
      REFRESH_TOKEN_EXPIRATION: '7d',
    };
    return cfg[key];
  }),
};

const mockRedisService = {
  exists: jest.fn(),
  set: jest.fn(),
  del: jest.fn(),
  get: jest.fn(),
};

// ── Suite ─────────────────────────────────────────────────────────────────────

describe('AuthService', () => {
  let service: AuthService;

  beforeEach(async () => {
    jest.clearAllMocks();

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        AuthService,
        { provide: getRepositoryToken(User), useValue: mockUsersRepository },
        { provide: JwtService, useValue: mockJwtService },
        { provide: ConfigService, useValue: mockConfigService },
        { provide: RedisService, useValue: mockRedisService },
        { provide: SessionsService, useValue: {} },
      ],
    }).compile();

    service = module.get<AuthService>(AuthService);
  });

  // ── login ─────────────────────────────────────────────────────────────────

  describe('login()', () => {
    const validDto = { email: 'test@example.com', password: 'Passw0rd!secure' };

    it('succeeds on valid credentials', async () => {
      mockUsersRepository.findOne.mockResolvedValue(makeUser());
      jest.spyOn(bcrypt, 'compare').mockResolvedValue(true as never);
      mockJwtService.sign.mockReturnValue('token');

      const result = await service.login(validDto);

      expect(result.accessToken).toBe('token');
      expect(result.user.email).toBe(validDto.email);
    });

    it('rejects on wrong password', async () => {
      mockUsersRepository.findOne.mockResolvedValue(makeUser());
      jest.spyOn(bcrypt, 'compare').mockResolvedValue(false as never);

      await expect(service.login(validDto)).rejects.toThrow(UnauthorizedException);
    });

    it('rejects when the email does not exist', async () => {
      mockUsersRepository.findOne.mockResolvedValue(null);

      await expect(service.login(validDto)).rejects.toThrow(UnauthorizedException);
    });

    it('rejects when the account is inactive', async () => {
      mockUsersRepository.findOne.mockResolvedValue(makeUser({ isActive: false }));
      jest.spyOn(bcrypt, 'compare').mockResolvedValue(true as never);

      await expect(service.login(validDto)).rejects.toThrow(UnauthorizedException);
    });
  });

  describe('changePassword()', () => {
    it('refuse un mot de passe actuel incorrect comme erreur de saisie', async () => {
      mockUsersRepository.findOne.mockResolvedValue(makeUser());
      jest.spyOn(bcrypt, 'compare').mockResolvedValue(false as never);

      await expect(service.changePassword('user-uuid', {
        currentPassword: 'incorrect', newPassword: 'nouveau-mot-de-passe',
      })).rejects.toThrow(BadRequestException);
      expect(mockUsersRepository.update).not.toHaveBeenCalled();
    });
  });

  // ── refreshToken ───────────────────────────────────────────────────────────

  describe('refreshToken()', () => {
    it('returns both accessToken and refreshToken (rotation)', async () => {
      mockJwtService.verify.mockReturnValue({
        sub: 'user-uuid', email: 'test@example.com', role: Role.ADMIN,
        typ: 'refresh', ver: 0, jti: REFRESH_JTI, exp: FUTURE_EXP,
      });
      mockRedisService.exists.mockResolvedValue(false);
      mockUsersRepository.findOne.mockResolvedValue(makeUser());
      mockJwtService.sign
        .mockReturnValueOnce('new-access-token')
        .mockReturnValueOnce('new-refresh-token');

      const result = await service.refreshToken('old-refresh-token');

      expect(result).toEqual({
        accessToken: 'new-access-token',
        refreshToken: 'new-refresh-token',
      });
    });

    it('blacklists the old refresh token in Redis after rotation', async () => {
      mockJwtService.verify.mockReturnValue({
        sub: 'user-uuid', email: 'test@example.com', role: Role.ADMIN,
        typ: 'refresh', ver: 0, jti: REFRESH_JTI, exp: FUTURE_EXP,
      });
      mockRedisService.exists.mockResolvedValue(false);
      mockUsersRepository.findOne.mockResolvedValue(makeUser());
      mockJwtService.sign.mockReturnValue('new-token');

      await service.refreshToken('old-refresh-token');

      expect(mockRedisService.set).toHaveBeenCalledWith(
        `blacklist:${REFRESH_JTI}`,
        1,
        expect.any(Number),
      );
      const ttlArg = mockRedisService.set.mock.calls[0][2] as number;
      expect(ttlArg).toBeGreaterThan(0);
    });

    it('rejects an already-blacklisted refresh token', async () => {
      mockJwtService.verify.mockReturnValue({
        sub: 'user-uuid', email: 'test@example.com', role: Role.ADMIN,
        typ: 'refresh', ver: 0, jti: REFRESH_JTI, exp: FUTURE_EXP,
      });
      mockRedisService.exists.mockResolvedValue(true); // already blacklisted

      await expect(service.refreshToken('stolen-refresh-token'))
        .rejects.toThrow(UnauthorizedException);

      expect(mockUsersRepository.findOne).not.toHaveBeenCalled();
      expect(mockRedisService.set).not.toHaveBeenCalled();
    });

    it('rejects when the user no longer exists', async () => {
      mockJwtService.verify.mockReturnValue({
        sub: 'user-uuid', email: 'test@example.com', role: Role.ADMIN,
        typ: 'refresh', ver: 0, jti: REFRESH_JTI, exp: FUTURE_EXP,
      });
      mockRedisService.exists.mockResolvedValue(false);
      mockUsersRepository.findOne.mockResolvedValue(null);

      await expect(service.refreshToken('valid-but-user-gone'))
        .rejects.toThrow(UnauthorizedException);
    });

    it('rejects when the JWT signature is invalid', async () => {
      mockJwtService.verify.mockImplementation(() => {
        throw new Error('invalid signature');
      });

      await expect(service.refreshToken('tampered-token'))
        .rejects.toThrow(UnauthorizedException);
    });

    it('does not write to Redis if token is already expired (ttl <= 0)', async () => {
      mockJwtService.verify.mockReturnValue({
        sub: 'user-uuid', email: 'test@example.com', role: Role.ADMIN,
        typ: 'refresh', ver: 0, jti: REFRESH_JTI, exp: PAST_EXP,
      });
      mockRedisService.exists.mockResolvedValue(false);
      mockUsersRepository.findOne.mockResolvedValue(makeUser());
      mockJwtService.sign.mockReturnValue('new-token');

      await service.refreshToken('nearly-expired-token');

      expect(mockRedisService.set).not.toHaveBeenCalled();
    });
  });

  // ── logout ─────────────────────────────────────────────────────────────────

  describe('logout()', () => {
    it('blacklists the access token jti with the correct TTL', async () => {
      mockJwtService.verify.mockReturnValue({
        sub: 'user-uuid', email: 'test@example.com', role: Role.ADMIN,
        jti: ACCESS_JTI, exp: FUTURE_EXP,
      });

      await service.logout('user-uuid', 'valid-access-token');

      expect(mockRedisService.set).toHaveBeenCalledWith(
        `blacklist:${ACCESS_JTI}`,
        1,
        expect.any(Number),
      );
      const ttlArg = mockRedisService.set.mock.calls[0][2] as number;
      expect(ttlArg).toBeGreaterThan(0);
    });

    it('is a no-op when the token has no jti', async () => {
      mockJwtService.verify.mockReturnValue({ sub: 'user-uuid', exp: FUTURE_EXP });

      await service.logout('user-uuid', 'token-without-jti');

      expect(mockRedisService.set).not.toHaveBeenCalled();
    });

    it('is a no-op when the token has no exp', async () => {
      mockJwtService.verify.mockReturnValue({ sub: 'user-uuid', jti: ACCESS_JTI });

      await service.logout('user-uuid', 'token-without-exp');

      expect(mockRedisService.set).not.toHaveBeenCalled();
    });

    it('is a no-op when the token is already expired (verify throws)', async () => {
      mockJwtService.verify.mockImplementation(() => {
        throw new Error('jwt expired');
      });

      await service.logout('user-uuid', 'already-expired-token');

      expect(mockRedisService.set).not.toHaveBeenCalled();
    });

    it('is a no-op when the token has an invalid signature (verify throws)', async () => {
      mockJwtService.verify.mockImplementation(() => {
        throw new Error('invalid signature');
      });

      await expect(service.logout('user-uuid', 'forged-token')).resolves.not.toThrow();
      expect(mockRedisService.set).not.toHaveBeenCalled();
    });

    it('is a no-op when the token is malformed (verify throws)', async () => {
      mockJwtService.verify.mockImplementation(() => { throw new Error('bad token'); });

      await expect(service.logout('user-uuid', 'malformed')).resolves.not.toThrow();
      expect(mockRedisService.set).not.toHaveBeenCalled();
    });
  });
});
