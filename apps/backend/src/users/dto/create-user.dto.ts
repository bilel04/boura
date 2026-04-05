import {
  IsEmail,
  IsString,
  MinLength,
  IsEnum,
  IsOptional,
  IsBoolean,
} from 'class-validator';
import { Role } from '../entities/user.entity';
import { Column } from 'typeorm';

export class CreateUserDto {
  @IsEmail({}, { message: 'Email invalide' })
  email!: string;

  @IsString()
  @MinLength(6, {
    message: 'Le mot de passe doit contenir au moins 6 caractères',
  })
  password!: string;

  @IsString()
  @MinLength(2, { message: 'Le nom doit contenir au moins 2 caractères' })
  name!: string;

  @IsEnum(Role, { message: 'Rôle invalide. Doit être ADMIN ou FLEURISTE' })
  role!: Role;

  @Column({ name: 'is_active', default: true })
  @IsBoolean()
  @IsOptional()
  isActive?: boolean = true;
}
