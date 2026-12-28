import { Transform } from 'class-transformer';
import { IsString, Matches, MaxLength, MinLength } from 'class-validator';

export class CreateUnitDto {
  @Transform(({ value }) => (typeof value === 'string' ? value.normalize('NFC').trim() : value))
  @IsString()
  @MinLength(1, { message: 'Le nom de l’unité est requis' })
  @MaxLength(20, { message: 'Le nom de l’unité ne doit pas dépasser 20 caractères' })
  // Le nom finit dans l’URL de suppression : ni « / », ni « .. »
  @Matches(/^[\p{L}\p{N}][\p{L}\p{N} .’'()-]*$/u, {
    message: 'Le nom doit commencer par une lettre ou un chiffre, sans « / » ni symbole spécial',
  })
  name!: string;
}
