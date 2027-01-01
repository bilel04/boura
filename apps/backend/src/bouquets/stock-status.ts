import type { EntityManager } from 'typeorm';

/** Les bouquets qui contiennent l'un de ces produits, et ceux désignés. */
const CONCERNED = `(
  b.id = ANY($2::uuid[]) OR EXISTS (
    SELECT 1 FROM bouquet_compositions bc
    WHERE bc.bouquet_id = b.id AND bc.product_id = ANY($1::uuid[])
  )
)`;

/** Un produit de la composition est sous son seuil, ou ne suffit pas à un bouquet. */
const SHORT = `EXISTS (
  SELECT 1
  FROM bouquet_compositions bc
  JOIN products p ON p.id = bc.product_id
  WHERE bc.bouquet_id = b.id
    AND p.stock_quantity < GREATEST(p.stock_alert_threshold, bc.quantity)
)`;

/**
 * Accorde la rupture automatique au stock : un bouquet disponible qui manque de
 * tiges passe en rupture, un bouquet en rupture qui n'en manque plus revient en
 * vente. Les bouquets « sur commande » et retirés ne bougent pas.
 *
 * À appeler après tout changement de stock, de seuil ou de composition, dans la
 * même transaction : les deux sont enregistrés ensemble, ou pas du tout.
 */
export async function syncBouquetStock(
  db: Pick<EntityManager, 'query'>,
  { productIds = [], bouquetIds = [] }: { productIds?: string[]; bouquetIds?: string[] },
): Promise<{ soldOut: number; restored: number }> {
  // Les bouquets concernés sont pris avant d'être jugés : deux changements de stock
  // simultanés passent l'un après l'autre, et le second voit ce que le premier a écrit.
  await db.query(
    `SELECT b.id FROM bouquets b WHERE ${CONCERNED} ORDER BY b.id FOR NO KEY UPDATE`,
    [productIds, bouquetIds],
  );
  const [counts] = await db.query<{ sold_out: number; restored: number }[]>(
    `WITH sold_out AS (
       UPDATE bouquets b SET status = 'out_of_stock', is_featured = false
       WHERE b.status = 'available' AND ${CONCERNED} AND ${SHORT}
       RETURNING b.id
     ), restored AS (
       UPDATE bouquets b SET status = 'available'
       WHERE b.status = 'out_of_stock' AND ${CONCERNED} AND NOT ${SHORT}
       RETURNING b.id
     )
     SELECT (SELECT COUNT(*) FROM sold_out)::int AS sold_out,
            (SELECT COUNT(*) FROM restored)::int AS restored`,
    [productIds, bouquetIds],
  );
  return { soldOut: counts?.sold_out ?? 0, restored: counts?.restored ?? 0 };
}
