import { Transform } from 'class-transformer';
import { IsEmail, IsOptional, IsString, Matches, MaxLength, MinLength, IsIn } from 'class-validator';
import { normalizeTunisianPhone } from '../phone';

// Littéraux plutôt qu'un gabarit : dans une chaîne, `\S` et `\.` perdent leur barre oblique
// Domaine principal ou court, avec `www.` ou `m.` (lien copié depuis un téléphone)
const INSTAGRAM_URL = /^https:\/\/((www|m)\.)?(instagram\.com|instagr\.am)\/\S+$/i;
const FACEBOOK_URL = /^https:\/\/((www|m)\.)?(facebook\.com|fb\.com)\/\S+$/i;

/** Chaque champ est optionnel ; `null` rétablit la valeur par défaut. */
export class UpdateShopInfoDto {
  @IsOptional()
  @IsString()
  @MaxLength(500)
  openingAnnouncement?: string | null;

  // Ramené à `+216 27 273 760` avant validation ; une saisie non reconnue reste telle quelle et échoue
  @IsOptional()
  @Transform(({ value }: { value: unknown }) =>
    typeof value === 'string' ? (normalizeTunisianPhone(value) ?? value) : value,
  )
  @Matches(/^\+216 \d{2} \d{3} \d{3}$/, {
    message: 'Numéro tunisien attendu : 8 chiffres, sans indicatif, par exemple 27 273 760',
  })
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
  @Matches(INSTAGRAM_URL, { message: 'Lien Instagram attendu (https://instagram.com/…)' })
  @MaxLength(200)
  instagram?: string | null;

  @IsOptional()
  @Matches(FACEBOOK_URL, { message: 'Lien Facebook attendu (https://facebook.com/…)' })
  @MaxLength(200)
  facebook?: string | null;

  @IsOptional()
  @IsIn(['true', 'false'])
  houmtSoukActive?: 'true' | 'false' | null;

  @IsOptional()
  @IsString()
  @MinLength(3, { message: 'Minimum 3 caractères' })
  @MaxLength(200, { message: 'Maximum 200 caractères' })
  houmtSoukAddress?: string | null;

  @IsOptional()
  @Transform(({ value }: { value: unknown }) =>
    typeof value === 'string' ? (normalizeTunisianPhone(value) ?? value) : value,
  )
  @Matches(/^\+216 \d{2} \d{3} \d{3}$/, {
    message: 'Numéro tunisien attendu : 8 chiffres, sans indicatif, par exemple 27 273 760',
  })
  houmtSoukPhone?: string | null;

  @IsOptional()
  @IsString()
  @MinLength(3, { message: 'Minimum 3 caractères' })
  @MaxLength(200, { message: 'Maximum 200 caractères' })
  houmtSoukHours?: string | null;
}
