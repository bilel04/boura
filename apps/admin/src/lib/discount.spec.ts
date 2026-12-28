import { describe, expect, it } from "vitest";
import { discountCents } from "./discount";

describe("discountCents", () => {
  // 100 TND d'articles et 10 TND de livraison : la livraison n'entre pas dans le calcul
  it("applique le pourcentage aux articles seuls", () => {
    expect(discountCents("%", "10", 10_000)).toBe(1_000);
  });

  it("lit un montant en dinars", () => {
    expect(discountCents("TND", "7.5", 10_000)).toBe(750);
    expect(discountCents("TND", "", 10_000)).toBe(0);
  });
});
