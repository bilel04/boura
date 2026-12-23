import type { ValueTransformer } from 'typeorm';

/**
 * PostgreSQL rend les décimaux en texte : « 10 » + « 7.50 » concaténerait.
 * À poser sur toute colonne décimale.
 */
export const decimalTransformer: ValueTransformer = {
  to: (value: unknown) => value,
  // `null` reste `null` : un bouquet sans prix fixe n'est pas un bouquet à 0
  from: (value: string | null | undefined) =>
    value === null || value === undefined ? value : Number(value),
};
