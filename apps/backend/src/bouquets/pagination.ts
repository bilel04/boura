// Taille de page maximale : le sitemap du client demande jusqu'à 500 bouquets d'un coup.
export const MAX_PAGE_SIZE = 500;
// Les listes du back-office n'en demandent jamais autant
export const ADMIN_MAX_PAGE_SIZE = 100;

// Le ValidationPipe global convertit les paramètres en nombres : un `page` ou un
// `limit` absent arrive en NaN et la valeur par défaut du contrôleur n'est jamais
// utilisée. On la rétablit ici, et on écarte aussi les valeurs nulles, négatives
// ou décimales, qui donneraient un `skip` invalide. Avec `max`, une valeur trop
// grande est ramenée à ce plafond.
export function positiveInt(
  value: unknown,
  fallback: number,
  max = Infinity,
): number {
  const number = Number(value);
  return Number.isInteger(number) && number >= 1
    ? Math.min(number, max)
    : fallback;
}
