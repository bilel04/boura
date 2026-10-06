import { OrderStatus } from '../orders/entities/order.entity';

/**
 * Popularité d'un bouquet : nombre de lignes de commande qui le contiennent, sur
 * les commandes en cours ou livrées des `popularityWindowDays()` derniers jours.
 * Seule définition de cette règle. Les brouillons, commandes en attente et
 * annulées ne comptent pas ; les commandes saisies en magasin ou par téléphone,
 * si, ce qui donne un signal utile même quand la commande en ligne est fermée.
 */
export const DEFAULT_POPULARITY_WINDOW_DAYS = 90;

/**
 * Décision D5 : sous ce nombre de commandes comptées, un tri « populaire » ne
 * reposerait que sur quelques commandes et paraîtrait aléatoire. Il se comporte
 * alors comme `newest`.
 */
export const DEFAULT_POPULARITY_MIN_ORDERS = 20;

// Entier ≥ 0 lu dans l'environnement ; une valeur absente ou invalide donne le défaut
function envInteger(name: string, fallback: number): number {
  const raw = process.env[name];
  const value = raw === undefined || raw.trim() === '' ? Number.NaN : Number(raw);
  return Number.isInteger(value) && value >= 0 ? value : fallback;
}

/** Réglable par `POPULARITY_WINDOW_DAYS` ; au moins 1 jour. */
export function popularityWindowDays(): number {
  return Math.max(1, envInteger('POPULARITY_WINDOW_DAYS', DEFAULT_POPULARITY_WINDOW_DAYS));
}

/** Réglable par `POPULARITY_MIN_ORDERS` ; 0 propose toujours le tri. */
export function popularityMinOrders(): number {
  return envInteger('POPULARITY_MIN_ORDERS', DEFAULT_POPULARITY_MIN_ORDERS);
}

const COUNTED_STATUSES = [
  OrderStatus.CONFIRMED,
  OrderStatus.PREPARING,
  OrderStatus.READY,
  OrderStatus.DELIVERED,
]
  .map((status) => `'${status}'`)
  .join(', ');

export const POPULARITY_SINCE_PARAM = 'popularitySince';

/** Début de la fenêtre de comptage, à passer en paramètre `popularitySince`. */
export function popularitySince(now = new Date()): Date {
  return new Date(now.getTime() - popularityWindowDays() * 24 * 60 * 60 * 1000);
}

/**
 * Nombre de commandes comptées du bouquet `alias`. Une ligne sans bouquet
 * (`bouquet_id` nul, bouquet supprimé) n'est jamais rattachée à un bouquet.
 */
export function popularitySql(alias = 'bouquet'): string {
  return `(
    SELECT COUNT(*)
    FROM order_items oi
    JOIN orders o ON o.id = oi.order_id
    WHERE oi.bouquet_id = ${alias}.id
      AND o.status IN (${COUNTED_STATUSES})
      AND o.created_at >= :${POPULARITY_SINCE_PARAM}
  )`;
}

/** Requête du nombre total de commandes comptées, pour décider du repli. */
export const POPULARITY_ORDERS_COUNT_SQL = `
  SELECT COUNT(DISTINCT o.id) AS count
  FROM orders o
  JOIN order_items oi ON oi.order_id = o.id
  WHERE oi.bouquet_id IS NOT NULL
    AND o.status IN (${COUNTED_STATUSES})
    AND o.created_at >= $1
`;
