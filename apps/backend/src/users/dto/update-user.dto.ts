import {
  IsBoolean,
  IsDateString,
  IsEmail,
  IsEnum,
  IsOptional,
  IsByteLength, IsString,
  MinLength,
  MaxLength,
  Matches,
} from 'class-validator';
import { ApiProperty } from '@nestjs/swagger';
import { Shop } from '../../common/shop';
import { Role } from '../entities/user.entity';

export class UpdateUserDto {
  @IsEmail({}, { message: 'Email invalide' })
  @IsOptional()
  email?: string;

  @IsString()
  // bcrypt ignore tout ce qui dépasse 72 octets
  @IsByteLength(0, 72, { message: 'Le mot de passe est trop long (72 caractères au plus, moins avec des accents)' })
  @MinLength(12, { message: 'Le mot de passe doit contenir au moins 12 caractères' })
  @Matches(/^(?=.*[a-z])(?=.*[A-Z])(?=.*\d)(?=.*[\W_]).+$/, {
    message: 'Le mot de passe doit contenir au moins une majuscule, une minuscule, un chiffre et un caractère spécial',
  })
  @IsOptional()
  password?: string;

  /** Le mot de passe de l'admin connecté, redemandé pour donner ou changer un accès admin. */
  @IsString()
  @MaxLength(1024)
  @IsOptional()
  currentPassword?: string;

  @IsString()
  @MinLength(2, { message: 'Le nom doit contenir au moins 2 caractères' })
  @IsOptional()
  name?: string;

  @IsEnum(Role, { message: 'Rôle invalide. Doit être ADMIN, FLEURISTE ou COURIER' })
  @IsOptional()
  role?: Role;

  @IsBoolean()
  @IsOptional()
  isActive?: boolean;

  /** L'atelier d'une fleuriste. */
  @IsOptional()
  @IsEnum(Shop, { message: 'Boutique inconnue' })
  @ApiProperty({ enum: Shop, enumName: 'Shop', required: false })
  shop?: Shop;

  /** Dernier jour d'accès (AAAA-MM-JJ) ; `null` retire la limite. Sans objet pour un admin. */
  @IsOptional()
  @Matches(/^\d{4}-\d{2}-\d{2}$/, { message: 'Date attendue au format AAAA-MM-JJ' })
  @IsDateString({}, { message: 'Date invalide' })
  accessEndsOn?: string | null;
}
