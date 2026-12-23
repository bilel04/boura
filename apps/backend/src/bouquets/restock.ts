import type { EntityManager } from 'typeorm';

/**
 * Remet en vente les bouquets en rupture automatique qui contiennent l'un de ces
 * produits, quand tous leurs produits sont revenus au-dessus du seuil. Un bouquet
 * retiré par l'admin n'est pas concerné.
 */
export async function restoreRestockedBouquets(
  db: Pick<EntityManager, 'query'>,
  productIds: string[],
): Promise<number> {
  const eligible = await db.query<{ id: string }[]>(
    `SELECT DISTINCT b.id
     FROM bouquets b
     JOIN bouquet_compositions bc_target ON bc_target.bouquet_id = b.id
     WHERE bc_target.product_id = ANY($1::uuid[])
       AND b.status = 'out_of_stock'
       AND NOT EXISTS (
         SELECT 1
         FROM bouquet_compositions bc
         JOIN products p ON p.id = bc.product_id
         WHERE bc.bouquet_id = b.id
           AND p.stock_quantity < p.stock_alert_threshold
       )`,
    [productIds],
  );

  if (!eligible?.length) return 0;

  await db.query(
    `UPDATE bouquets SET status = 'available' WHERE id = ANY($1::uuid[])`,
    [eligible.map(row => row.id)],
  );
  return eligible.length;
}
