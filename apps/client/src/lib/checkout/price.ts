/** Les frais de livraison d'un panier : inconnus n'est pas nuls. */
export type Fee =
  | { kind: "unknown" }
  /** Les tarifs ne se chargent pas. */
  | { kind: "unavailable" }
  | { kind: "pickup" }
  | { kind: "zone"; zone: string; price: number };

export function deliveryFee(
  choice: { deliveryType: "LIVRAISON" | "MAGASIN"; deliveryZone: string } | undefined,
  zones: readonly { name: string; price: number }[] | undefined,
  failed = false,
): Fee {
  if (choice?.deliveryType === "MAGASIN") return { kind: "pickup" };
  // Une liste déjà reçue reste bonne même si son actualisation échoue
  if (!zones) return { kind: failed ? "unavailable" : "unknown" };
  const zone = zones.find((candidate) => candidate.name === choice?.deliveryZone);
  return zone ? { kind: "zone", zone: zone.name, price: zone.price } : { kind: "unknown" };
}

/** Le total à payer, ou `null` tant que les frais sont inconnus. */
export function totalOf(subtotal: number, fee: Fee): number | null {
  if (fee.kind === "unknown" || fee.kind === "unavailable") return null;
  return Math.round((subtotal + (fee.kind === "zone" ? fee.price : 0)) * 1000) / 1000;
}
