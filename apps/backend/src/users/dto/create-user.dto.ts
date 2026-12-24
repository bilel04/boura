import {
  IsEmail,
  IsString,
  MinLength,
  IsEnum,
  IsOptional,
  IsBoolean,
} from 'class-validator';
import { Role } from '../entities/user.entity';
import { AdminChosenPassword } from './password.rules';

export class CreateUserDto {
  @IsEmail({}, { message: 'Email invalide' })
  email!: string;

  @AdminChosenPassword()
  password!: string;

  @IsString()
  @MinLength(2, { message: 'Le nom doit contenir au moins 2 caractères' })
  name!: string;

  @IsEnum(Role, { message: 'Rôle invalide. Doit être ADMIN ou FLEURISTE' })
  role!: Role;

  @IsBoolean()
  @IsOptional()
  isActive?: boolean = true;
}
