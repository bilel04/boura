import { IsEmail, IsOptional, IsString, Matches, MaxLength, MinLength } from 'class-validator';

const SOCIAL = (host: string) =>
  new RegExp(`^https://(www\.)?${host.replace('.', '\.')}/\S+$`, 'i');

/** Chaque champ est optionnel ; `null` rétablit la valeur par défaut. */
export class UpdateShopInfoDto {
  @IsOptional()
  @Matches(/^\+?[0-9 ]{8,20}$/, { message: 'Numéro invalide (chiffres et espaces, 8 à 20 caractères)' })
  phone?: string | null;

  @IsOptional()
  @IsEmail({}, { message: 'Adresse e-mail invalide' })
  @MaxLength(120)
  email?: string | null;

  @IsOptional()
  @IsString()
  @MinLength(3, { message: 'Minimum 3 caractères' })
  @MaxLength(200, { message: 'Maximum 200 caractères' })
  address?: string | null;

  @IsOptional()
  @IsString()
  @MinLength(3, { message: 'Minimum 3 caractères' })
  @MaxLength(200, { message: 'Maximum 200 caractères' })
  hours?: string | null;

  @IsOptional()
  @Matches(SOCIAL('instagram.com'), { message: 'Lien Instagram attendu (https://instagram.com/…)' })
  @MaxLength(200)
  instagram?: string | null;

  @IsOptional()
  @Matches(SOCIAL('facebook.com'), { message: 'Lien Facebook attendu (https://facebook.com/…)' })
  @MaxLength(200)
  facebook?: string | null;
}
