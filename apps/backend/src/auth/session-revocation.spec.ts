import { UnauthorizedException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { JwtService } from '@nestjs/jwt';
import * as bcrypt from 'bcryptjs';
import { Repository } from 'typeorm';
import { RedisService } from '../redis/redis.service';
import { Role, User } from '../users/entities/user.entity';
import { AuthService } from './auth.service';
import { SessionsService } from './sessions.service';
import { JwtStrategy } from './strategies/jwt.strategy';

// Le même secret des deux côtés : seul le champ `typ` sépare alors les jetons
const config = new ConfigService({
  JWT_SECRET: 'same-secret',
  REFRESH_TOKEN_SECRET: 'same-secret',
});

describe('Révocation des sessions', () => {
  let user: User;
  let auth: AuthService;
  let strategy: JwtStrategy;
  const jwt = new JwtService();

  const check = (token: string) =>
    strategy.validate(null, jwt.decode(token));

  beforeEach(async () => {
    user = {
      id: 'u1',
      email: 'admin@example.test',
      role: Role.ADMIN,
      isActive: true,
      tokenVersion: 0,
      passwordHash: await bcrypt.hash('ancien-mot-de-passe', 4),
    } as User;
    const users = {
      findOne: async () => ({ ...user }),
      findOneOrFail: async () => ({ ...user }),
      update: async (_id: string, changes: Record<string, unknown>) => {
        const { tokenVersion, ...rest } = changes;
        Object.assign(user, rest);
        if (tokenVersion) user.tokenVersion += 1;
      },
    } as unknown as Repository<User>;
    const blacklist = new Set<string>();
    const redis = {
      exists: async (key: string) => blacklist.has(key),
      set: async (key: string) => void blacklist.add(key),
    } as unknown as RedisService;
    auth = new AuthService(users, jwt, config, redis, { revokeAll: async () => {} } as unknown as SessionsService);
    strategy = new JwtStrategy(config, users, redis);
  });

  const login = () =>
    auth.login({ email: user.email, password: 'ancien-mot-de-passe' });

  it('refuse un jeton de renouvellement à la place d’un jeton d’accès', async () => {
    const session = await login();
    await expect(check(session.accessToken)).resolves.toBeDefined();
    await expect(check(session.refreshToken)).rejects.toThrow(
      UnauthorizedException,
    );
    await expect(auth.refreshToken(session.accessToken)).rejects.toThrow(
      UnauthorizedException,
    );
  });

  it('révoque les deux jetons à la déconnexion, pas les autres sessions', async () => {
    const session = await login();
    const other = await login();
    await auth.logout(user.id, session.accessToken, session.refreshToken);

    await expect(check(session.accessToken)).rejects.toThrow('révoqué');
    await expect(auth.refreshToken(session.refreshToken)).rejects.toThrow(
      'révoqué',
    );
    await expect(check(other.accessToken)).resolves.toBeDefined();
  });

  it('coupe les anciennes sessions au changement de mot de passe et rend une paire valide', async () => {
    const session = await login();
    const renewed = await auth.changePassword(user.id, {
      currentPassword: 'ancien-mot-de-passe',
      newPassword: 'nouveau-mot-de-passe',
    });

    await expect(check(session.accessToken)).rejects.toThrow('révoqué');
    await expect(auth.refreshToken(session.refreshToken)).rejects.toThrow(
      'révoqué',
    );
    await expect(check(renewed.accessToken)).resolves.toBeDefined();
    await expect(auth.refreshToken(renewed.refreshToken)).resolves.toBeDefined();
  });
});
