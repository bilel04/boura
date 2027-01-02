import { expect, test } from "@playwright/test";
import { deliveryFee, totalOf } from "../src/lib/checkout/price";

const zones = [{ name: "Midoun", price: 8 }, { name: "Mezraya", price: 0 }];
const deliver = (deliveryZone: string) => ({ deliveryType: "LIVRAISON" as const, deliveryZone });

test("100 TND hors frais, puis 108 avec une zone à 8 TND", () => {
  expect(deliveryFee(undefined, zones)).toEqual({ kind: "unknown" });
  expect(totalOf(100, deliveryFee(undefined, zones))).toBeNull();
  expect(totalOf(100, deliveryFee(deliver("Midoun"), zones))).toBe(108);
});

test("zone gratuite et retrait : le total est connu", () => {
  expect(deliveryFee(deliver("Mezraya"), zones)).toEqual({ kind: "zone", zone: "Mezraya", price: 0 });
  expect(totalOf(100, deliveryFee(deliver("Mezraya"), zones))).toBe(100);
  expect(totalOf(100, deliveryFee({ deliveryType: "MAGASIN", deliveryZone: "Midoun" }, undefined, true))).toBe(100);
});

test("API indisponible ou zone retirée : aucun total", () => {
  expect(deliveryFee(deliver("Midoun"), undefined, true)).toEqual({ kind: "unavailable" });
  expect(deliveryFee(deliver("Midoun"), undefined)).toEqual({ kind: "unknown" });
  expect(deliveryFee(deliver("Ajim"), zones)).toEqual({ kind: "unknown" });
  // La liste déjà reçue reste utilisable
  expect(totalOf(100, deliveryFee(deliver("Midoun"), zones, true))).toBe(108);
});

test("les millimes ne dérivent pas", () => {
  expect(totalOf(64.999, { kind: "zone", zone: "Midoun", price: 8.002 })).toBe(73.001);
});
