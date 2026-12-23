import type { EntityManager } from 'typeorm';

/**
 * Remet en vente les bouquets en rupture automatique qui contiennent l'un de ces
 * produits, quand chacun de leurs produits est revenu au seuil et suffit à un
 * bouquet. Une seule instruction : le statut est revérifié à l'écriture, un
 * retrait fait au même moment par l'admin n'est pas écrasé.
 */
export async function restoreRestockedBouquets(
  db: Pick<EntityManager, 'query'>,
  productIds: string[],
): Promise<number> {
  const restored = await db.query<{ id: string }[]>(
    `WITH restored AS (
       UPDATE bouquets b SET status = 'available'
       WHERE b.status = 'out_of_stock'
         AND EXISTS (
           SELECT 1 FROM bouquet_compositions bc
           WHERE bc.bouquet_id = b.id AND bc.product_id = ANY($1::uuid[])
         )
         AND NOT EXISTS (
           SELECT 1
           FROM bouquet_compositions bc
           JOIN products p ON p.id = bc.product_id
           WHERE bc.bouquet_id = b.id
             AND p.stock_quantity < GREATEST(p.stock_alert_threshold, bc.quantity)
         )
       RETURNING b.id
     )
     SELECT id FROM restored`,
    [productIds],
  );
  return restored?.length ?? 0;
}
