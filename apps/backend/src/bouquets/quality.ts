import { effectivePriceSql } from './effective-price';

/**
 * Ce que l'admin vérifie dans le catalogue. Chaque condition sert au compteur
 * du tableau de bord **et** à la liste filtrée : les deux ne peuvent pas se contredire.
 * Les bouquets retirés ne sont jamais comptés.
 */
export const BOUQUET_CHECKS = ['photo', 'description', 'outOfStock', 'onRequest'] as const;
export type BouquetCheck = (typeof BOUQUET_CHECKS)[number];

/** En dessous, une description ne dit pas grand-chose du bouquet. */
export const SHORT_DESCRIPTION = 40;

export const NOT_RETIRED_SQL = `bouquet.status <> 'retired'`;

const CONDITIONS: Record<BouquetCheck, string> = {
  photo: `COALESCE(TRIM(bouquet.images ->> 'main'), '') = ''`,
  description: `char_length(regexp_replace(COALESCE(bouquet.description, ''), '^\\s+|\\s+$', '', 'g')) < ${SHORT_DESCRIPTION}`,
  outOfStock: `bouquet.status = 'out_of_stock'`,
  // Le site écrit « Prix sur demande » pour un prix inconnu comme pour 0
  onRequest: `COALESCE(${effectivePriceSql('bouquet')}, 0) = 0`,
};

export const checkSql = (check: BouquetCheck) => CONDITIONS[check];
