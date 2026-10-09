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

export const HEX_COLOR_PATTERN = /^#[0-9A-F]{6}$/;

// Majuscules : un seul format en base, quelle que soit la saisie
export const toUpperHex = ({ value }: { value: unknown }) =>
  typeof value === 'string' ? value.trim().toUpperCase() : value;

export class CreateColorDto {
  @Transform(({ value }) => (typeof value === 'string' ? value.trim() : value))
  @IsString()
  @MinLength(2, { message: 'Le nom doit contenir au moins 2 caractères' })
  @MaxLength(30, { message: 'Le nom ne doit pas dépasser 30 caractères' })
  name!: string;

  @Transform(toUpperHex)
  @Matches(HEX_COLOR_PATTERN, {
    message: 'Le code couleur doit être au format #RRGGBB, par exemple #C62828',
  })
  hex!: string;

  @IsInt()
  @Min(0)
  @IsOptional()
  displayOrder?: number;

  @IsBoolean()
  @IsOptional()
  isActive?: boolean;
}
