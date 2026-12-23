import { Injectable, UnauthorizedException } from '@nestjs/common';
import { PassportStrategy } from '@nestjs/passport';
import { ExtractJwt, Strategy } from 'passport-jwt';
import { ConfigService } from '@nestjs/config';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { Request } from 'express';
import { Role, User } from '../../users/entities/user.entity';
import { RedisService } from '../../redis/redis.service';

export interface JwtPayload {
  sub: string; // user id
  email: string;
  role: Role;
  typ: 'access' | 'refresh'; // chaque jeton ne sert qu'à son point d'entrée
  ver: number; // users.token_version à l'émission
  jti: string; // unique token ID used for blacklisting
  exp?: number; // expiration timestamp (set by jwt library)
}

@Injectable()
export class JwtStrategy extends PassportStrategy(Strategy) {
  constructor(
    configService: ConfigService,
    @InjectRepository(User)
    private readonly usersRepository: Repository<User>,
    private readonly redisService: RedisService,
  ) {
    super({
      jwtFromRequest: ExtractJwt.fromAuthHeaderAsBearerToken(),
      ignoreExpiration: false,
      secretOrKey: configService.get<string>('JWT_SECRET')!,
      passReqToCallback: true,
    });
  }

  async validate(
    _req: Request | null,
    payload: JwtPayload,
  ): Promise<{ id: string; email: string; role: Role }> {
    if (payload.typ !== 'access') {
      throw new UnauthorizedException('Type de jeton invalide');
    }

    // Reject blacklisted tokens (logged-out sessions)
    if (payload.jti) {
      const isBlacklisted = await this.redisService.exists(`blacklist:${payload.jti}`);
      if (isBlacklisted) {
        throw new UnauthorizedException('Token révoqué');
      }
    }

    const user = await this.usersRepository.findOne({
      where: { id: payload.sub, isActive: true },
    });

    if (!user) {
      throw new UnauthorizedException('User not found or inactive');
    }
    if (payload.ver !== user.tokenVersion) {
      throw new UnauthorizedException('Token révoqué');
    }

    // Rôle et e-mail lus en base : un changement vaut dès la requête suivante
    return { id: user.id, email: user.email, role: user.role };
  }
}
