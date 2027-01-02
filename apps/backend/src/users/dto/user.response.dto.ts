import { ApiProperty } from '@nestjs/swagger';
import { Shop } from '../../common/shop';
import { Role } from '../entities/user.entity';

/** Compte tel que renvoyé : jamais l'empreinte du mot de passe ni la version des jetons. */
export class UserDto {
  id!: string;
  email!: string;
  name!: string;

  @ApiProperty({ enum: Role, enumName: 'Role' })
  role!: Role;

  isActive!: boolean;

  @ApiProperty({ enum: Shop, enumName: 'Shop' })
  shop!: Shop;

  accessEndsOn?: string | null;
  mustChangePassword!: boolean;
  lastLoginAt?: Date | null;
  createdAt!: Date;
  updatedAt?: Date;
}

export class CreatedUserDto extends UserDto {
  /** Faux : l'administrateur doit donner le mot de passe lui-même. */
  accessEmailSent!: boolean;
}
