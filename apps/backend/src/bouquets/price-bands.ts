/**
 * Tranches de prix proposées dans les filtres. Seule définition : le client les
 * reçoit avec leurs compteurs par `GET /bouquets/facets`, il ne les recopie pas.
 * `range` est au format de `priceRanges[]` (bornes incluses, d'où les .99).
 */
export const PRICE_BANDS: readonly { range: string; label: string }[] = [
  { range: '0-59.99', label: 'Moins de 60 DT' },
  { range: '60-99.99', label: '60 – 100 DT' },
  { range: '100-', label: 'Plus de 100 DT' },
];
