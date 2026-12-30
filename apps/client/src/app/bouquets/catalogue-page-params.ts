export const first = (value: string | string[] | undefined) => [value].flat()[0];

/** `?prix=60-99.99`, une tranche du catalogue ; ce que l'API refuserait est ignoré. */
export function priceParam(value: string | string[] | undefined) {
  const range = first(value);
  const match = range?.match(/^(\d+(?:\.\d+)?)-(\d+(?:\.\d+)?)?$/);
  if (!match || (match[2] && Number(match[1]) > Number(match[2]))) return undefined;
  return range;
}
