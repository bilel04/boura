import {
  Injectable,
  NotFoundException,
  ConflictException,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import * as bcryptjs from 'bcryptjs';
import { SessionsService } from '../auth/sessions.service';
import { User } from './entities/user.entity';
import { CreateUserDto } from './dto/create-user.dto';
import { UpdateUserDto } from './dto/update-user.dto';

@Injectable()
export class UsersService {
  constructor(
    @InjectRepository(User)
    private usersRepository: Repository<User>,
    private readonly sessions: SessionsService,
  ) {}

  async findAll(): Promise<User[]> {
    return this.usersRepository.find({
      select: [
        'id',
        'email',
        'name',
        'role',
        'isActive',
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

  async create(createUserDto: CreateUserDto): Promise<User> {
    const { email, password, name, role, isActive } = createUserDto;

    // Vérifier si email existe déjà
    const existingUser = await this.usersRepository.findOne({
      where: { email },
    });

    if (existingUser) {
      throw new ConflictException('Un utilisateur avec cet email existe déjà');
    }

    // Hash password
    const passwordHash = await bcryptjs.hash(password, 10);

    // Créer user
    const user = this.usersRepository.create({
      email,
      passwordHash,
      name,
      role,
      isActive: isActive,
    });

    const savedUser = await this.usersRepository.save(user);

    // Relu : seule une entité chargée masque l'empreinte du mot de passe
    return this.findOne(savedUser.id);
  }

  async update(id: string, updateUserDto: UpdateUserDto): Promise<User> {
    const user = await this.findOne(id);

    // Si email change, vérifier qu'il n'existe pas déjà
    if (updateUserDto.email && updateUserDto.email !== user.email) {
      const existingUser = await this.usersRepository.findOne({
        where: { email: updateUserDto.email },
      });

      if (existingUser) {
        throw new ConflictException(
          'Un utilisateur avec cet email existe déjà',
        );
      }
    }

    const { password, ...rest } = updateUserDto;
    const updateData: Partial<User> = { ...rest };

    if (password) {
      updateData.passwordHash = await bcryptjs.hash(password, 10);
    }

    // Mot de passe, rôle, e-mail ou désactivation : les sessions ouvertes tombent
    const revokesSessions =
      !!password ||
      (!!rest.role && rest.role !== user.role) ||
      (!!rest.email && rest.email !== user.email) ||
      rest.isActive === false;

    if (revokesSessions) {
      await this.sessions.revokeAll(id, (manager) =>
        manager.update(User, id, { ...updateData, tokenVersion: () => 'token_version + 1' }),
      );
    } else {
      await this.usersRepository.update(id, updateData);
    }

    return this.findOne(id);
  }

  async remove(id: string): Promise<{ message: string }> {
    const user = await this.findOne(id);

    // Soft delete: mettre is_active à false
    await this.sessions.revokeAll(id, (manager) =>
      manager.update(User, id, { isActive: false, tokenVersion: () => 'token_version + 1' }),
    );

    return {
      message: `Utilisateur ${user.email} désactivé avec succès`,
    };
  }

  // Helper pour Auth module (déjà utilisé)
  async findByEmail(email: string): Promise<User | null> {
    return this.usersRepository.findOne({ where: { email } });
  }
}
