export const first = (value: string | string[] | undefined) => [value].flat()[0];

/** `?prix=60-99.99`, une tranche du catalogue ; toute autre forme est ignorée. */
export function priceParam(value: string | string[] | undefined) {
  const range = first(value);
  return range && /^\d+(\.\d+)?-(\d+(\.\d+)?)?$/.test(range) ? range : undefined;
}
