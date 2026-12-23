import { ApiProperty } from '@nestjs/swagger';
import { Role } from '../entities/user.entity';

/** Compte tel que renvoyé : jamais l'empreinte du mot de passe ni la version des jetons. */
export class UserDto {
  id!: string;
  email!: string;
  name!: string;

  @ApiProperty({ enum: Role, enumName: 'Role' })
  role!: Role;

  isActive!: boolean;
  mustChangePassword!: boolean;
  lastLoginAt?: Date | null;
  createdAt!: Date;
  updatedAt?: Date;
}
