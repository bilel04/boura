import { Test, TestingModule } from '@nestjs/testing';
import { BadRequestException, UnauthorizedException } from '@nestjs/common';
import { getRepositoryToken } from '@nestjs/typeorm';
import * as bcrypt from 'bcryptjs';

jest.mock('bcryptjs', () => ({ compare: jest.fn(), hashSync: () => 'empreinte-factice' }));

import { AuthService } from './auth.service';
import { ReauthService } from './reauth.service';
import { RateLimiterService } from '../common/rate-limit/rate-limiter.service';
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
    lastLoginAt: new Date(),
    createdAt: new Date(),
    updatedAt: new Date(),
    ...overrides,
  } as User;
}

// ── Mocks ────────────────────────────────────────────────────────────────────

const mockUsersRepository = {
  findOne: jest.fn(),
  find: jest.fn(),
  update: jest.fn(),
};

// ── Suite ─────────────────────────────────────────────────────────────────────

describe('AuthService', () => {
  let service: AuthService;

  beforeEach(async () => {
    jest.clearAllMocks();

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        AuthService,
        ReauthService,
        RateLimiterService,
        { provide: getRepositoryToken(User), useValue: mockUsersRepository },
        { provide: SessionsService, useValue: { create: () => Promise.resolve('identifiant') } },
      ],
    }).compile();

    service = module.get<AuthService>(AuthService);
  });

  // ── login ─────────────────────────────────────────────────────────────────

  describe('login()', () => {
    const validDto = { email: 'test@example.com', password: 'Passw0rd!secure' };

    it('succeeds on valid credentials', async () => {
      mockUsersRepository.find.mockResolvedValue([makeUser()]);
      jest.spyOn(bcrypt, 'compare').mockResolvedValue(true as never);
      const result = await service.login(validDto);

      expect(result.user.email).toBe(validDto.email);
    });

    it('rejects on wrong password', async () => {
      mockUsersRepository.find.mockResolvedValue([makeUser()]);
      jest.spyOn(bcrypt, 'compare').mockResolvedValue(false as never);

      await expect(service.login(validDto)).rejects.toThrow(UnauthorizedException);
    });

    it('compare aussi sans compte, pour que la durée ne dise pas qui existe', async () => {
      mockUsersRepository.find.mockResolvedValue([]);
      jest.spyOn(bcrypt, 'compare').mockResolvedValue(false as never);

      await expect(service.login(validDto)).rejects.toThrow(UnauthorizedException);
      expect(bcrypt.compare).toHaveBeenCalledWith(validDto.password, 'empreinte-factice');
    });

    it('rejects when the email does not exist', async () => {
      mockUsersRepository.find.mockResolvedValue([]);

      await expect(service.login(validDto)).rejects.toThrow(UnauthorizedException);
    });

    it('rejects when the account is inactive', async () => {
      mockUsersRepository.find.mockResolvedValue([makeUser({ isActive: false })]);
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

});
