import { Transform } from 'class-transformer';
import {
  IsBoolean,
  IsInt,
  IsOptional,
  IsString,
  Matches,
  MaxLength,
  Min,
  MinLength,
} from 'class-validator';
import { HEX_COLOR_PATTERN, toUpperHex } from './create-color.dto';

// Pas de `slug` : il sert de valeur au filtre `colors[]`, le changer casserait les liens existants
export class UpdateColorDto {
  @Transform(({ value }) => (typeof value === 'string' ? value.trim() : value))
  @IsString()
  @MinLength(2, { message: 'Le nom doit contenir au moins 2 caractères' })
  @MaxLength(30, { message: 'Le nom ne doit pas dépasser 30 caractères' })
  @IsOptional()
  name?: string;

  @Transform(toUpperHex)
  @Matches(HEX_COLOR_PATTERN, {
    message: 'Le code couleur doit être au format #RRGGBB, par exemple #C62828',
  })
  @IsOptional()
  hex?: string;

  @IsInt()
  @Min(0)
  @IsOptional()
  displayOrder?: number;

  @IsBoolean()
  @IsOptional()
  isActive?: boolean;
}
