import { BadRequestException, Injectable, Logger, UnauthorizedException } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import * as bcrypt from 'bcryptjs';
import { User } from '../users/entities/user.entity';
import { LoginDto } from './dto/login.dto';
import { ChangePasswordDto } from './dto/change-password.dto';
import { AuthResponseDto } from './dto/auth-response.dto';
import { SessionsService } from './sessions.service';


@Injectable()
export class AuthService {
  private readonly logger = new Logger(AuthService.name);

  constructor(
    @InjectRepository(User)
    private readonly usersRepository: Repository<User>,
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
      user: {
        id: user.id,
        email: user.email,
        name: user.name,
        role: user.role,
        mustChangePassword: user.mustChangePassword,
      },
    };
  }

  /** Ferme toutes les sessions du compte, celle en cours comprise. */
  async changePassword(userId: string, dto: ChangePasswordDto): Promise<void> {
    const user = await this.usersRepository.findOne({ where: { id: userId } });

    if (!user) throw new UnauthorizedException('Utilisateur introuvable');

    const isValid = await bcrypt.compare(dto.currentPassword, user.passwordHash);
    if (!isValid) throw new BadRequestException('Mot de passe actuel incorrect');

    const passwordHash = await bcrypt.hash(dto.newPassword, 10);
    await this.usersRepository.update(userId, {
      passwordHash,
      mustChangePassword: false,
    });
    await this.sessions.revokeAll(userId);
    this.logger.log(`Mot de passe changé: ${user.email}`);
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
}
