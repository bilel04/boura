import { ConflictException } from '@nestjs/common';

/** Ce que le site doit faire d'un refus, sans lire le texte français. */
export enum OrderConflictCode {
  SLOT_FULL = 'SLOT_FULL',
  SLOT_UNAVAILABLE = 'SLOT_UNAVAILABLE',
  SLOT_TOO_SOON_TO_PREPAY = 'SLOT_TOO_SOON_TO_PREPAY',
  PRICE_CHANGED = 'PRICE_CHANGED',
  REQUEST_REUSED = 'REQUEST_REUSED',
}

export const orderConflict = (code: OrderConflictCode, message: string) =>
  new ConflictException({ message, code, error: 'Conflict' });
