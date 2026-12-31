import {
  IsEmail,
  IsByteLength, IsString,
  MinLength,
  MaxLength,
  Matches,
  IsEnum,
  IsOptional,
  IsBoolean,
  IsDateString,
} from 'class-validator';
import { ApiProperty } from '@nestjs/swagger';
import { Shop } from '../../common/shop';
import { Role } from '../entities/user.entity';

export class CreateUserDto {
  @IsEmail({}, { message: 'Email invalide' })
  email!: string;

  @IsString()
  // bcrypt ignore tout ce qui dépasse 72 octets
  @IsByteLength(0, 72, { message: 'Le mot de passe est trop long (72 caractères au plus, moins avec des accents)' })
  @MinLength(12, { message: 'Le mot de passe doit contenir au moins 12 caractères' })
  @Matches(/^(?=.*[a-z])(?=.*[A-Z])(?=.*\d)(?=.*[\W_]).+$/, {
    message: 'Le mot de passe doit contenir au moins une majuscule, une minuscule, un chiffre et un caractère spécial',
  })
  // Envoyé par e-mail : ces caractères s'y liraient « &amp; » ou « &lt; »
  @Matches(/^[^&<>"]*$/, { message: 'Le mot de passe provisoire ne peut pas contenir & < > "' })
  password!: string;

  /** Le mot de passe de l'admin connecté, exigé pour créer un autre admin. */
  @IsString()
  @MaxLength(1024)
  @IsOptional()
  currentPassword?: string;

  @IsString()
  @MinLength(2, { message: 'Le nom doit contenir au moins 2 caractères' })
  name!: string;

  @IsEnum(Role, { message: 'Rôle invalide. Doit être ADMIN, FLEURISTE ou COURIER' })
  role!: Role;

  @IsBoolean()
  @IsOptional()
  isActive?: boolean = true;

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
