import { applyDecorators } from '@nestjs/common';
import { IsString, Matches, MinLength } from 'class-validator';

/** La règle d'un mot de passe choisi par un admin, à la création comme à la modification. */
export const AdminChosenPassword = () =>
  applyDecorators(
    IsString(),
    MinLength(12, { message: 'Le mot de passe doit contenir au moins 12 caractères' }),
    Matches(/^(?=.*[a-z])(?=.*[A-Z])(?=.*\d)(?=.*[\W_]).+$/, {
      message: 'Le mot de passe doit contenir au moins une majuscule, une minuscule, un chiffre et un caractère spécial',
    }),
  );
