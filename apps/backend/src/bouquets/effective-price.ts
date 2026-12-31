import { BadRequestException } from '@nestjs/common';

/**
 * Prix effectif d'un bouquet : le prix saisi, sinon la somme de ses compositions,
 * sinon NULL (prix inconnu). Seule définition SQL de cette règle ; un prix inconnu
 * ne passe aucun filtre de prix, se trie en dernier et ne compte pas dans un MIN.
 * `Bouquet.calculated_price` en est l'équivalent côté entité, quand les compositions
 * sont chargées (il renvoie 0 pour un prix inconnu).
 */
export function effectivePriceSql(alias = 'bouquet'): string {
  return `COALESCE(${alias}.price, (
    SELECT SUM(p.price * bc.quantity)
    FROM bouquet_compositions bc
    JOIN products p ON p.id = bc.product_id
    WHERE bc.bouquet_id = ${alias}.id
  ))`;
}

/**
 * Prix comparé à un budget : un bouquet à 0 s'affiche « Prix sur demande », son
 * prix est donc inconnu et il n'entre dans aucune tranche.
 */
export function budgetPriceSql(alias = 'bouquet'): string {
  return `NULLIF(${effectivePriceSql(alias)}, 0)`;
}

export interface PriceRange {
  min?: number;
  max?: number;
}

/**
 * Condition SQL d'une tranche et ses paramètres. `key` rend les noms de
 * paramètres uniques quand plusieurs tranches sont dans la même requête.
 */
export function priceRangeCondition(
  priceSql: string,
  range: PriceRange,
  key: string,
): { sql: string; values: Record<string, number> } {
  const bounds: string[] = [];
  const values: Record<string, number> = {};

  if (range.min !== undefined) {
    bounds.push(`${priceSql} >= :${key}Min`);
    values[`${key}Min`] = range.min;
  }
  if (range.max !== undefined) {
    bounds.push(`${priceSql} <= :${key}Max`);
    values[`${key}Max`] = range.max;
  }

  return { sql: `(${bounds.join(' AND ')})`, values };
}

// Chaque tranche ajoute une condition : sans plafond, une requête publique coûte ce
// que le visiteur veut. Le site n'en propose que trois (`PRICE_BANDS`).
export const MAX_PRICE_RANGES = 5;

const PRICE_RANGE_PATTERN = /^(\d+(?:\.\d+)?)?-(\d+(?:\.\d+)?)?$/;

/**
 * Lit les intervalles `min-max` de la query string (`0-60`, `100-`, `-60`).
 * Bornes incluses ; une des deux peut manquer.
 */
export function parsePriceRanges(raw?: string | string[]): PriceRange[] {
  if (raw === undefined) return [];

  const values = Array.isArray(raw) ? raw : [raw];
  if (values.length > MAX_PRICE_RANGES) {
    throw new BadRequestException(`${MAX_PRICE_RANGES} tranches de prix au plus.`);
  }

  return values.map((value) => {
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
