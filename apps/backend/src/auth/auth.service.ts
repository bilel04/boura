import { BadRequestException, Injectable, Logger, UnauthorizedException } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { ConfigService } from '@nestjs/config';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { randomUUID } from 'node:crypto';
import * as bcrypt from 'bcryptjs';
import { User } from '../users/entities/user.entity';
import { LoginDto } from './dto/login.dto';
import { ChangePasswordDto } from './dto/change-password.dto';
import { AuthResponseDto, RefreshResponseDto } from './dto/auth-response.dto';
import { JwtPayload } from './strategies/jwt.strategy';
import { RedisService } from '../redis/redis.service';
import { SessionsService } from './sessions.service';


@Injectable()
export class AuthService {
  private readonly logger = new Logger(AuthService.name);

  constructor(
    @InjectRepository(User)
    private readonly usersRepository: Repository<User>,
    private readonly jwtService: JwtService,
    private readonly configService: ConfigService,
    private readonly redisService: RedisService,
    private readonly sessions: SessionsService,
  ) {}

  /** Ouvre une session et rend l'identifiant que portera le cookie. */
  openSession(userId: string): Promise<string> {
    return this.sessions.create(userId);
  }

  async closeSession(sessionId: string): Promise<void> {
    await this.sessions.revoke(sessionId);
  }

  async login(loginDto: LoginDto): Promise<AuthResponseDto> {
    const { email, password } = loginDto;

    const user = await this.usersRepository.findOne({ where: { email } });

    const isPasswordValid =
      user !== null && (await bcrypt.compare(password, user.passwordHash));

    if (!isPasswordValid) {
      this.logger.warn(`Tentative de connexion échouée: ${email}`);
      throw new UnauthorizedException('Identifiants invalides');
    }

    if (!user.isActive) {
      this.logger.warn(`Compte désactivé - tentative de connexion: ${email}`);
      throw new UnauthorizedException('Compte désactivé');
    }

    await this.usersRepository.update(user.id, { lastLoginAt: new Date() });
    this.logger.log(`Connexion réussie: ${email} (${user.role})`);

    return {
      accessToken: this.generateAccessToken(user),
      refreshToken: this.generateRefreshToken(user),
      user: {
        id: user.id,
        email: user.email,
        name: user.name,
        role: user.role,
        mustChangePassword: user.mustChangePassword,
      },
    };
  }

  async changePassword(
    userId: string,
    dto: ChangePasswordDto,
  ): Promise<RefreshResponseDto> {
    const user = await this.usersRepository.findOne({ where: { id: userId } });

    if (!user) throw new UnauthorizedException('Utilisateur introuvable');

    const isValid = await bcrypt.compare(dto.currentPassword, user.passwordHash);
    if (!isValid) throw new BadRequestException('Mot de passe actuel incorrect');

    const passwordHash = await bcrypt.hash(dto.newPassword, 10);
    await this.usersRepository.update(userId, {
      passwordHash,
      mustChangePassword: false,
      tokenVersion: () => 'token_version + 1',
    });
    await this.sessions.revokeAll(userId);
    this.logger.log(`Mot de passe changé: ${user.email}`);

    // La session courante reçoit de nouveaux jetons ; toutes les autres tombent
    const updated = await this.usersRepository.findOneOrFail({
      where: { id: userId },
    });
    return {
      accessToken: this.generateAccessToken(updated),
      refreshToken: this.generateRefreshToken(updated),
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

    if (payload.typ !== 'refresh') {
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
    if (payload.ver !== user.tokenVersion) {
      throw new UnauthorizedException('Refresh token révoqué');
    }

    // Blacklist old refresh token for the remainder of its lifetime
    await this.revoke(payload);

    return {
      accessToken: this.generateAccessToken(user),
      refreshToken: this.generateRefreshToken(user),
    };
  }

  /** Révoque les deux jetons de la session, sans toucher aux autres. */
  async logout(
    userId: string,
    accessToken: string,
    refreshToken?: string,
  ): Promise<void> {
    const tokens: [string | undefined, string][] = [
      [accessToken, 'JWT_SECRET'],
      [refreshToken, 'REFRESH_TOKEN_SECRET'],
    ];
    for (const [token, secret] of tokens) {
      if (!token) continue;
      let payload: JwtPayload;
      try {
        payload = this.jwtService.verify<JwtPayload>(token, {
          secret: this.configService.get(secret),
        });
      } catch {
        continue; // Expiré ou signature invalide : rien à révoquer
      }
      if (payload.sub === userId) await this.revoke(payload);
    }
  }

  private async revoke(payload: JwtPayload): Promise<void> {
    if (!payload.jti || !payload.exp) return;
    const ttl = payload.exp - Math.floor(Date.now() / 1000);
    if (ttl > 0) {
      await this.redisService.set(`blacklist:${payload.jti}`, 1, ttl);
    }
  }

  async getMe(userId: string): Promise<User> {
    const user = await this.usersRepository.findOne({
      where: { id: userId },
      select: ['id', 'email', 'name', 'role', 'isActive', 'createdAt', 'mustChangePassword'],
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
      typ: 'access',
      ver: user.tokenVersion,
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
      typ: 'refresh',
      ver: user.tokenVersion,
      jti: randomUUID(),
    };

    return this.jwtService.sign(payload, {
      secret: this.configService.get('REFRESH_TOKEN_SECRET'),
      expiresIn: this.configService.get('REFRESH_TOKEN_EXPIRATION') || '24h',
    });
  }
}
