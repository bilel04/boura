import { BadRequestException, Injectable, Logger, UnauthorizedException } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import * as bcrypt from 'bcryptjs';
import { randomUUID } from 'node:crypto';
import { findByEmail } from '../users/find-by-email';
import { maskEmail } from '../common/mask-email';
import { User, accessOpen } from '../users/entities/user.entity';
import { LoginDto } from './dto/login.dto';
import { ChangePasswordDto } from './dto/change-password.dto';
import { AuthResponseDto } from './dto/auth-response.dto';
import { SessionsService, type VerifiedAccount } from './sessions.service';
import { ReauthService } from './reauth.service';

/** Empreinte d'un mot de passe que personne ne connaît, au même coût que les vraies. */
const ABSENT_HASH = bcrypt.hashSync(randomUUID(), 10);

@Injectable()
export class AuthService {
  private readonly logger = new Logger(AuthService.name);

  constructor(
    @InjectRepository(User)
    private readonly usersRepository: Repository<User>,
    private readonly sessions: SessionsService,
    private readonly reauth: ReauthService,
  ) {}

  async closeSession(sessionId: string): Promise<void> {
    await this.sessions.revoke(sessionId);
  }

  /** Rend aussi l'identifiant de session, que le contrôleur pose dans le cookie. */
  async login(loginDto: LoginDto): Promise<AuthResponseDto & { token: string }> {
    const { email, password } = loginDto;

    const user = await findByEmail(this.usersRepository, email);

    // Comparé même sans compte : la durée de la réponse ne dit pas qui existe
    const matches = await bcrypt.compare(password, user?.passwordHash ?? ABSENT_HASH);

    if (!user || !matches) {
      this.logger.warn(`Tentative de connexion échouée: ${maskEmail(email)}`);
      throw new UnauthorizedException('Identifiants invalides');
    }

    if (!accessOpen(user)) {
      this.logger.warn(`Compte désactivé - tentative de connexion: ${maskEmail(email)}`);
      throw new UnauthorizedException('Compte désactivé');
    }

    const token = await this.openSession(user);
    await this.usersRepository.update(user.id, { lastLoginAt: new Date() });
    this.logger.log(`Connexion réussie: ${maskEmail(email)} (${user.role})`);

    return {
      token,
      user: {
        id: user.id,
        email: user.email,
        name: user.name,
        role: user.role,
        mustChangePassword: user.mustChangePassword,
      },
    };
  }

  /** Ferme toutes les sessions du compte et en rouvre une, dont il rend l'identifiant. */
  async changePassword(userId: string, dto: ChangePasswordDto): Promise<string> {
    const user = await this.usersRepository.findOne({ where: { id: userId } });

    if (!user) throw new UnauthorizedException('Utilisateur introuvable');

    const isValid = await this.reauth.matches(userId, dto.currentPassword, user.passwordHash);
    if (!isValid) throw new BadRequestException('Mot de passe actuel incorrect');
    if (dto.newPassword === dto.currentPassword) {
      throw new BadRequestException('Le nouveau mot de passe doit être différent de l’actuel');
    }

    const passwordHash = await bcrypt.hash(dto.newPassword, 10);
    await this.sessions.revokeAll(userId, async (manager) => {
      // Conditionnelle : un autre changement a pu passer depuis la vérification
      const { affected } = await manager.update(
        User,
        { id: userId, passwordHash: user.passwordHash, isActive: true },
        { passwordHash, mustChangePassword: false, tokenVersion: () => 'token_version + 1' },
      );
      if (!affected) throw new BadRequestException('Mot de passe actuel incorrect');
    });
    this.logger.log(`Mot de passe changé: ${maskEmail(user.email)}`);
    return this.openSession({ id: userId, email: user.email, passwordHash });
  }

  async getMe(userId: string): Promise<User> {
    const user = await this.usersRepository.findOne({
      where: { id: userId },
      select: ['id', 'email', 'name', 'role', 'isActive', 'shop', 'accessEndsOn', 'createdAt', 'mustChangePassword'],
    });

    if (!user) {
      throw new UnauthorizedException('User not found');
    }

    return user;
  }

  private async openSession(account: VerifiedAccount): Promise<string> {
    const token = await this.sessions.create(account);
    if (!token) throw new UnauthorizedException('Identifiants invalides');
    return token;
  }
}
