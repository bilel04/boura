import { Injectable, Logger, UnauthorizedException } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { ConfigService } from '@nestjs/config';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { randomUUID } from 'node:crypto';
import * as bcrypt from 'bcryptjs';
import { User } from '../users/entities/user.entity';
import { LoginDto } from './dto/login.dto';
import { AuthResponseDto, RefreshResponseDto } from './dto/auth-response.dto';
import { JwtPayload } from './strategies/jwt.strategy';
import { RedisService } from '../redis/redis.service';

const MAX_LOGIN_ATTEMPTS = 5;
const LOCKOUT_WINDOW_SECONDS = 900; // 15 minutes

@Injectable()
export class AuthService {
  private readonly logger = new Logger(AuthService.name);

  constructor(
    @InjectRepository(User)
    private readonly usersRepository: Repository<User>,
    private readonly jwtService: JwtService,
    private readonly configService: ConfigService,
    private readonly redisService: RedisService,
  ) {}

  async login(loginDto: LoginDto): Promise<AuthResponseDto> {
    const { email, password } = loginDto;
    const lockKey = `login_attempts:${email}`;

    // Fail-fast: reject before hitting the DB if account is locked
    const attempts = (await this.redisService.get<number>(lockKey)) ?? 0;
    if (attempts >= MAX_LOGIN_ATTEMPTS) {
      this.logger.warn(`Compte verrouillé - tentative bloquée: ${email}`);
      throw new UnauthorizedException(
        'Compte temporairement verrouillé. Réessayez dans 15 minutes.',
      );
    }

    const user = await this.usersRepository.findOne({ where: { email } });

    // Combine "user not found" and "wrong password" into one branch so the
    // response time and error message are identical — prevents email enumeration
    const isPasswordValid =
      user !== null && (await bcrypt.compare(password, user.passwordHash));

    if (!isPasswordValid) {
      this.logger.warn(`Tentative de connexion échouée: ${email}`);
      await this.redisService.set(lockKey, attempts + 1, LOCKOUT_WINDOW_SECONDS);
      throw new UnauthorizedException('Identifiants invalides');
    }

    if (!user!.isActive) {
      this.logger.warn(`Compte désactivé - tentative de connexion: ${email}`);
      throw new UnauthorizedException('Compte désactivé');
    }

    // Successful login — reset the failure counter
    await this.redisService.del(lockKey);
    await this.usersRepository.update(user!.id, { lastLoginAt: new Date() });

    this.logger.log(`Connexion réussie: ${email} (${user!.role})`);

    return {
      accessToken: this.generateAccessToken(user!),
      refreshToken: this.generateRefreshToken(user!),
      user: {
        id: user!.id,
        email: user!.email,
        name: user!.name,
        role: user!.role,
      },
    };
  }

  async refreshToken(oldRefreshToken: string): Promise<RefreshResponseDto> {
    let payload: JwtPayload;

    try {
      payload = this.jwtService.verify<JwtPayload>(oldRefreshToken, {
        secret: this.configService.get('REFRESH_TOKEN_SECRET'),
      });
    } catch {
      throw new UnauthorizedException('Refresh token invalide');
    }

    // Reject if old refresh token has already been rotated (blacklisted)
    const isBlacklisted = await this.redisService.exists(`blacklist:${payload.jti}`);
    if (isBlacklisted) {
      throw new UnauthorizedException('Refresh token révoqué');
    }

    const user = await this.usersRepository.findOne({
      where: { id: payload.sub, isActive: true },
    });

    if (!user) {
      throw new UnauthorizedException('Utilisateur introuvable');
    }

    // Blacklist old refresh token for the remainder of its lifetime
    if (payload.exp) {
      const ttl = payload.exp - Math.floor(Date.now() / 1000);
      if (ttl > 0) {
        await this.redisService.set(`blacklist:${payload.jti}`, 1, ttl);
      }
    }

    return {
      accessToken: this.generateAccessToken(user),
      refreshToken: this.generateRefreshToken(user),
    };
  }

  async logout(accessToken: string): Promise<void> {
    let payload: JwtPayload;

    try {
      payload = this.jwtService.decode<JwtPayload>(accessToken);
    } catch {
      return; // Malformed token — nothing to blacklist
    }

    if (!payload?.jti || !payload?.exp) return;

    const ttl = payload.exp - Math.floor(Date.now() / 1000);
    if (ttl > 0) {
      await this.redisService.set(`blacklist:${payload.jti}`, 1, ttl);
    }
  }

  async getMe(userId: string): Promise<User> {
    const user = await this.usersRepository.findOne({
      where: { id: userId },
      select: ['id', 'email', 'name', 'role', 'isActive', 'createdAt'],
    });

    if (!user) {
      throw new UnauthorizedException('User not found');
    }

    return user;
  }

  private generateAccessToken(user: User): string {
    const payload: JwtPayload = {
      sub: user.id,
      email: user.email,
      role: user.role,
      jti: randomUUID(),
    };

    return this.jwtService.sign(payload, {
      secret: this.configService.get('JWT_SECRET'),
      expiresIn: this.configService.get('JWT_EXPIRATION') || '15m',
    });
  }

  private generateRefreshToken(user: User): string {
    const payload: JwtPayload = {
      sub: user.id,
      email: user.email,
      role: user.role,
      jti: randomUUID(),
    };

    return this.jwtService.sign(payload, {
      secret: this.configService.get('REFRESH_TOKEN_SECRET'),
      expiresIn: this.configService.get('REFRESH_TOKEN_EXPIRATION') || '7d',
    });
  }
}
