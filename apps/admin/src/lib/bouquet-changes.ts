import type { CreateBouquetInput } from "@/schemas/bouquet.schema";

export interface CompositionLine {
  productId: string;
  quantity: string | number;
}

/** Vide, `null` et `undefined` se valent ; l'ordre ne compte pas. */
function normalize(values: Partial<CreateBouquetInput>, lines: CompositionLine[]) {
  const text = (value: string | null | undefined) => value || "";
  const amount = (value: unknown) =>
    value === undefined || value === null || value === "" ? "" : Number(value);
  return JSON.stringify([
    text(values.name),
    text(values.description),
    text(values.categoryId),
    [...(values.colorIds ?? [])].sort(),
    amount(values.price),
    amount(values.compareAtPrice),
    text(values.badge),
    values.status ?? "available",
    Boolean(values.sameDayDelivery),
    Boolean(values.isFeatured),
    // La galerie et la miniature suivent la photo principale
    text(values.images?.main),
    lines
      .map((line) => `${line.productId}:${Number(line.quantity)}`)
      .sort(),
  ]);
}

export function hasBouquetChanges(
  origin: Partial<CreateBouquetInput>,
  values: Partial<CreateBouquetInput>,
  lines: CompositionLine[] = [],
) {
  return normalize(origin, []) !== normalize(values, lines);
}
