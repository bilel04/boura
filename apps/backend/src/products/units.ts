import { BadRequestException } from '@nestjs/common';

/** Unités proposées tant que l'admin n'a pas modifié la liste. */
export const DEFAULT_UNITS = ['TIGE', 'BOUQUET', 'PIECE', 'PAPIER'];
export const UNITS_KEY = 'catalog.units';

/** Noms sous lesquels de vieux produits portent encore une unité. */
const LEGACY_NAMES: Record<string, string> = { TIGE: 'stem', BOUQUET: 'bunch', PIECE: 'piece' };

export function storedNames(unit: string): string[] {
  return LEGACY_NAMES[unit] ? [unit, LEGACY_NAMES[unit]] : [unit];
}

/** Compare sans casse ni accents : « Pièce » désigne l'unité PIECE. */
export function unitKey(name: string): string {
  return name.trim().normalize('NFD').replace(/\p{Diacritic}/gu, '').toUpperCase();
}

export function parseUnits(stored: string | undefined): string[] {
  return stored ? (JSON.parse(stored) as string[]) : [...DEFAULT_UNITS];
}

/** La liste tient dans la colonne `settings.value` (255 caractères). */
export function serializeUnits(units: string[]): string {
  const value = JSON.stringify(units);
  if (value.length > 255) throw new BadRequestException('La liste des unités est pleine : retirez-en une d’abord');
  return value;
}
