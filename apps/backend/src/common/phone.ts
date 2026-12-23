import { applyDecorators } from '@nestjs/common';
import { Transform } from 'class-transformer';
import { Matches } from 'class-validator';
import { parsePhoneNumberFromString } from 'libphonenumber-js/min';

/** `+216…` pour un numéro valide (un numéro sans indicatif est tunisien), sinon la saisie. */
export function normalizePhone(value: unknown): unknown {
  if (typeof value !== 'string') return value;
  const phone = parsePhoneNumberFromString(value, 'TN');
  return phone?.isValid() ? phone.number : value.trim();
}

export const isTunisian = (phone: string): boolean => phone.startsWith('+216');

const normalize = Transform(({ value }: { value: unknown }) => normalizePhone(value));

/** Un acheteur peut habiter à l'étranger. */
export const BuyerPhone = () =>
  applyDecorators(
    normalize,
    Matches(/^\+[1-9]\d{6,14}$/, { message: 'Numéro de téléphone invalide. Ex : 23 345 678 ou +33 6 12 34 56 78' }),
  ) as PropertyDecorator;

/** La personne à joindre à la livraison est en Tunisie. */
export const LocalPhone = () =>
  applyDecorators(
    normalize,
    Matches(/^\+216\d{8}$/, { message: 'Numéro tunisien attendu. Ex : 23 345 678' }),
  ) as PropertyDecorator;

export const LowerEmail = () =>
  Transform(({ value }: { value: unknown }) =>
    typeof value === 'string' ? value.trim().toLowerCase() : value,
  );
