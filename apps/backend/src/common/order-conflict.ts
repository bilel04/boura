import { BadRequestException, ConflictException } from '@nestjs/common';

/** Ce que le site doit faire d'un refus, sans lire le texte français. */
export enum OrderConflictCode {
  SLOT_FULL = 'SLOT_FULL',
  SLOT_UNAVAILABLE = 'SLOT_UNAVAILABLE',
  ZONE_UNAVAILABLE = 'ZONE_UNAVAILABLE',
  SLOT_TOO_SOON_TO_PREPAY = 'SLOT_TOO_SOON_TO_PREPAY',
  PRICE_CHANGED = 'PRICE_CHANGED',
  REQUEST_REUSED = 'REQUEST_REUSED',
  TOO_MANY_PENDING = 'TOO_MANY_PENDING',
}

export const orderConflict = (code: OrderConflictCode, message: string) =>
  new ConflictException({ message, code, error: 'Conflict' });

/** Même code sur un refus qui reste un 400 : le statut ne change pas, le site sait quoi refaire. */
export const orderRefusal = (code: OrderConflictCode, message: string) =>
  new BadRequestException({ message, code, error: 'Bad Request' });
