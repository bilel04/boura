/**
 * Une remise porte sur les articles, jamais sur la livraison : même calcul pour
 * la fiche, la vente sur place et la confirmation. L'API refuse au-delà.
 */
export function discountCents(unit: string, value: string, itemsCents: number) {
  return unit === "%" ? Math.round((itemsCents * Number(value)) / 100) : Math.round(Number(value) * 100);
}

export const DISCOUNT_BEYOND_ITEMS = "La remise dépasse le montant des articles.";
