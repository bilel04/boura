import { BadRequestException } from '@nestjs/common';

/**
 * Prix effectif d'un bouquet : le prix saisi, sinon la somme de ses compositions,
 * sinon 0. Seule définition SQL de cette règle ; `Bouquet.calculated_price` en est
 * l'équivalent côté entité, quand les compositions sont chargées.
 */
export function effectivePriceSql(alias = 'bouquet'): string {
  return `COALESCE(${alias}.price, (
    SELECT SUM(p.price * bc.quantity)
    FROM bouquet_compositions bc
    JOIN products p ON p.id = bc.product_id
    WHERE bc.bouquet_id = ${alias}.id
  ), 0)`;
}

export interface PriceRange {
  min?: number;
  max?: number;
}

const PRICE_RANGE_PATTERN = /^(\d+(?:\.\d+)?)?-(\d+(?:\.\d+)?)?$/;

/**
 * Lit les intervalles `min-max` de la query string (`0-60`, `100-`, `-60`).
 * Bornes incluses ; une des deux peut manquer.
 */
export function parsePriceRanges(raw?: string | string[]): PriceRange[] {
  if (raw === undefined) return [];

  return (Array.isArray(raw) ? raw : [raw]).map((value) => {
    const match = PRICE_RANGE_PATTERN.exec(value);
    const min = match?.[1] === undefined ? undefined : Number(match[1]);
    const max = match?.[2] === undefined ? undefined : Number(match[2]);

    if (
      !match ||
      (min === undefined && max === undefined) ||
      (min !== undefined && max !== undefined && min > max)
    ) {
      throw new BadRequestException(
        `Tranche de prix invalide : "${value}". Format attendu : "min-max", par exemple "60-100" ou "100-".`,
      );
    }

    return { min, max };
  });
}
