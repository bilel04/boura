// Le ValidationPipe global convertit les paramètres en nombres : un `page` ou un
// `limit` absent arrive en NaN et la valeur par défaut du contrôleur n'est jamais
// utilisée. On la rétablit ici, et on écarte aussi les valeurs nulles, négatives
// ou décimales, qui donneraient un `skip` invalide.
export function positiveInt(value: unknown, fallback: number): number {
  const number = Number(value);
  return Number.isInteger(number) && number >= 1 ? number : fallback;
}
