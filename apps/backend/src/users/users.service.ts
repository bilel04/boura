import {
  Injectable,
  NotFoundException,
  ConflictException,
  ForbiddenException,
  Logger,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { EntityManager, Repository } from 'typeorm';
import * as bcryptjs from 'bcryptjs';
import { SessionsService } from '../auth/sessions.service';
import { ReauthService } from '../auth/reauth.service';
import { EmailService } from '../email/email.service';
import { accessOpen, Role, User } from './entities/user.entity';
import { normalizeEmail, sameEmail } from './find-by-email';
import { CreateUserDto } from './dto/create-user.dto';
import { UpdateUserDto } from './dto/update-user.dto';

@Injectable()
export class UsersService {
  private readonly logger = new Logger(UsersService.name);

  constructor(
    @InjectRepository(User)
    private usersRepository: Repository<User>,
    private readonly sessions: SessionsService,
    private readonly emails: EmailService,
    private readonly reauth: ReauthService,
  ) {}

  async findAll(): Promise<User[]> {
    return this.usersRepository.find({
      select: [
        'id',
        'email',
        'name',
        'role',
        'isActive',
        'shop',
        'accessEndsOn',
        'mustChangePassword',
        'lastLoginAt',
        'createdAt',
        'updatedAt',
      ],
      order: { createdAt: 'DESC' },
    });
  }

  async findOne(id: string): Promise<User> {
    const user = await this.usersRepository.findOne({
      where: { id },
      select: [
        'id',
        'email',
        'name',
        'role',
        'isActive',
        'shop',
        'accessEndsOn',
        'mustChangePassword',
        'lastLoginAt',
        'createdAt',
        'updatedAt',
      ],
    });

    if (!user) {
      throw new NotFoundException(`User avec ID ${id} introuvable`);
    }

    return user;
  }

  async create(createUserDto: CreateUserDto, actorId: string): Promise<User & { accessEmailSent: boolean }> {
    // Un nouvel admin serait une porte d'entrée pour qui n'a volé qu'une session
    if (createUserDto.role === Role.ADMIN) await this.requireActorPassword(actorId, createUserDto.currentPassword);
    const { password, name, role, isActive, shop, accessEndsOn } = createUserDto;
    const email = normalizeEmail(createUserDto.email);

    // Vérifier si email existe déjà
    await this.assertEmailFree(email);

    // Hash password
    const passwordHash = await bcryptjs.hash(password, 10);

    // Créer user
    const user = this.usersRepository.create({
      email,
      passwordHash,
      name,
      role,
      isActive: isActive,
      shop,
      // Un admin n'a pas de fin d'accès : personne ne doit pouvoir se verrouiller dehors
      accessEndsOn: role === Role.ADMIN ? null : accessEndsOn,
      mustChangePassword: true,
    });

    const savedUser = await this.usersRepository.save(user);

    // Relu : seule une entité chargée masque l'empreinte du mot de passe
    const created = await this.findOne(savedUser.id);
    return Object.assign(created, { accessEmailSent: await this.sendAccess(created, password) });
  }

  /** Le compte existe déjà : un e-mail perdu se remplace de vive voix, il n'annule rien. */
  private async sendAccess(user: User, password: string): Promise<boolean> {
    if (!accessOpen(user)) return false;
    try {
      await this.emails.sendNewMember(user, password);
      return true;
    } catch (error) {
      // Jamais le message : il peut reprendre le mot de passe
      this.logger.error(`E-mail d'accès non envoyé, compte ${user.id} : ${(error as Error).name}`);
      return false;
    }
  }

  async update(id: string, updateUserDto: UpdateUserDto, actorId: string): Promise<User> {
    const user = await this.findOne(id);
    // L'adresse peut écrire l'identifiant autrement (majuscules) : seul celui de la base compte
    const userId = user.id;
    const deactivates = updateUserDto.isActive === false;
    const changesRole = !!updateUserDto.role && updateUserDto.role !== user.role;
    if (userId === actorId && (deactivates || changesRole)) {
      throw new ForbiddenException('Vous ne pouvez ni désactiver votre compte ni changer votre rôle');
    }
    // Sans l'ancien mot de passe, une session volée suffirait à s'approprier le compte
    if (userId === actorId && updateUserDto.password) {
      throw new ForbiddenException('Changez votre mot de passe depuis l’écran « Changer le mot de passe »');
    }
    if (userId !== actorId && (updateUserDto.role ?? user.role) === Role.ADMIN && (updateUserDto.password || changesRole)) {
      await this.requireActorPassword(actorId, updateUserDto.currentPassword);
    }

    const { password, currentPassword: _, ...rest } = updateUserDto;
    const updateData: Partial<User> = { ...rest };
    if (rest.email) updateData.email = normalizeEmail(rest.email);
    // Une autre écriture de la même adresse n'est pas un changement d'adresse
    const changesEmail = !!updateData.email && updateData.email !== normalizeEmail(user.email);
    if (changesEmail) await this.assertEmailFree(updateData.email!);
    // Sinon l'écriture en base reste : un ancien jumeau à la casse près rendrait un doublon
    else delete updateData.email;
    if ((updateUserDto.role ?? user.role) === Role.ADMIN) updateData.accessEndsOn = null;

    if (password) {
      updateData.passwordHash = await bcryptjs.hash(password, 10);
      // Choisi par un autre : à remplacer à la prochaine connexion
      if (userId !== actorId) updateData.mustChangePassword = true;
    }

    // Mot de passe, rôle, e-mail ou désactivation : les sessions ouvertes tombent
    const revokesSessions =
      !!password ||
      changesRole ||
      changesEmail ||
      deactivates;

    if (revokesSessions) {
      await this.sessions.revokeAll(userId, async (manager) => {
        if (deactivates || (changesRole && updateUserDto.role !== Role.ADMIN)) {
          await this.keepAnAdmin(manager, userId);
        }
        await manager.update(User, userId, { ...updateData, tokenVersion: () => 'token_version + 1' });
      });
    } else {
      await this.usersRepository.update(userId, updateData);
    }

    return this.findOne(userId);
  }

  async remove(id: string, actorId: string): Promise<{ message: string }> {
    const user = await this.findOne(id);
    const userId = user.id;
    if (userId === actorId) {
      throw new ForbiddenException('Vous ne pouvez pas désactiver votre compte');
    }

    // Soft delete: mettre is_active à false
    await this.sessions.revokeAll(userId, async (manager) => {
      await this.keepAnAdmin(manager, userId);
      await manager.update(User, userId, { isActive: false, tokenVersion: () => 'token_version + 1' });
    });

    return {
      message: `Utilisateur ${user.email} désactivé avec succès`,
    };
  }

  private requireActorPassword(actorId: string, password: string | undefined): Promise<void> {
    return this.reauth.require(actorId, password, 'Saisissez votre mot de passe pour donner ou changer un accès administrateur');
  }

  /**
   * Verrouille les admins actifs jusqu'à la fin de la transaction : de deux
   * retraits simultanés, le second relit la liste après le premier.
   */
  private async keepAnAdmin(manager: EntityManager, leavingId: string): Promise<void> {
    const admins = await manager.find(User, {
      where: { role: Role.ADMIN, isActive: true },
      order: { id: 'ASC' },
      lock: { mode: 'pessimistic_write' },
    });
    if (admins.length === 1 && admins[0].id === leavingId) {
      throw new ConflictException('Impossible de retirer le dernier administrateur actif');
    }
  }

  private async assertEmailFree(email: string): Promise<void> {
    if (await this.usersRepository.existsBy({ email: sameEmail(email) })) {
      throw new ConflictException('Un utilisateur avec cet email existe déjà');
    }
  }
}
