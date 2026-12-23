import type { EntityManager } from 'typeorm';
import { slugify } from '../common/utils/slugify';

/** Adresse libre pour un nouveau bouquet : `nom`, puis `nom-2`, `nom-3`… */
export async function uniqueBouquetSlug(manager: EntityManager, name: string): Promise<string> {
  const base = slugify(name) || 'bouquet';
  // Deux créations simultanées du même nom attendent leur tour
  await manager.query('SELECT pg_advisory_xact_lock(hashtext($1))', [`bouquet-slug:${base}`]);
  const rows = await manager.query<{ slug: string }[]>(
    'SELECT slug FROM bouquets WHERE slug = $1 OR slug LIKE $2',
    [base, `${base}-%`],
  );
  const taken = new Set((rows ?? []).map(row => row.slug));
  if (!taken.has(base)) return base;

  let suffix = 2;
  while (taken.has(`${base}-${suffix}`)) suffix += 1;
  return `${base}-${suffix}`;
}
